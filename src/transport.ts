import {validCursorPage} from './pagination.js'
import {setTimeout as delay} from 'node:timers/promises'
import {
  AccountingKitError,
  isRecord,
  parseRetryAfter,
  responseError,
  safeId,
} from './response-errors.js'

export interface AccountingKitResponseMetadata {
  attempt: number
  status: number
  requestId: string | null
  idempotentReplayed: boolean | null
  retryAfterSeconds?: number
}

export interface AccountingKitRequestOptions {
  /** Cancels waiting, including response consumption. Cannot undo a submitted write. */
  signal?: AbortSignal
  /** Total milliseconds per call, including retries. Defaults to 30s when retries are enabled. */
  timeoutMs?: number
  /** Additional attempts for transient GET failures only. Defaults to zero, maximum three. */
  maxRetries?: number
  /** Called once per HTTP response, including intermediate attempts. Observer failures are ignored. */
  onResponse?: (metadata: AccountingKitResponseMetadata) => void
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  idempotencyKey?: string
  response?: 'list' | 'cursor' | 'page' | 'void' | 'attachment' | 'pdf'
}

const SECRET_FIELD = /token|secret|password|authorization|signature|api[_-]?key/i
const TRANSIENT_STATUS = new Set([408, 429, 502, 503, 504])

export function requestControls({
  signal,
  timeoutMs,
  maxRetries = 0,
  onResponse,
}: AccountingKitRequestOptions) {
  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 3)
    throw new RangeError('maxRetries must be an integer between 0 and 3')
  if (
    timeoutMs !== undefined &&
    (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2_147_483_647)
  )
    throw new RangeError('timeoutMs must be an integer between 1 and 2147483647')
  return {signal, timeoutMs, maxRetries, onResponse}
}

function prepareRequest(apiKey: string, options: RequestOptions, signal: AbortSignal | undefined) {
  const secrets = [apiKey.trim()]
  const headers = new Headers({Accept: 'application/json', Authorization: `Bearer ${apiKey}`})
  // A business key can be a single digit. Treating it as a credential would hide unrelated IDs.
  if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey)
  let body: string | undefined
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(options.body, (key, value: unknown) => {
      if (typeof value === 'string' && value && SECRET_FIELD.test(key)) secrets.push(value)
      return value
    })
  }
  return {
    secrets,
    init: {method: options.method ?? 'GET', headers, body, signal, redirect: 'error' as const},
  }
}

function observe(
  onResponse: AccountingKitRequestOptions['onResponse'],
  metadata: AccountingKitResponseMetadata,
) {
  if (!onResponse) return
  try {
    void Promise.resolve(onResponse({...metadata})).catch(() => {})
  } catch {
    // A telemetry failure must never turn a completed write into an apparent failure.
  }
}

function validPage(meta: unknown): boolean {
  if (!isRecord(meta)) return false
  const total = meta.total_records ?? meta.total
  if (!Number.isSafeInteger(total) || Number(total) < 0) return false
  return ['current_page', 'page', 'limit', 'total_pages'].every(key => {
    const value = meta[key]
    return (
      value === undefined ||
      (Number.isSafeInteger(value) && Number(value) >= (key === 'total_pages' ? 0 : 1))
    )
  })
}

async function download(response: Response, kind: 'pdf' | 'attachment') {
  if (response.status === 204 || response.status === 205) throw new Error()
  const contentType = response.headers.get('content-type') ?? 'application/octet-stream'
  const bytes = await response.arrayBuffer()
  if (kind === 'attachment') return {bytes, contentType}
  const type = contentType.split(';')[0]?.trim().toLowerCase()
  if (!bytes.byteLength || (type !== 'application/pdf' && type !== 'application/octet-stream'))
    throw new Error()
  return bytes
}

function collection(kind: 'list' | 'cursor' | 'page', data: unknown, meta: unknown) {
  if (!Array.isArray(data) || !data.every(isRecord)) throw new Error()
  if (kind === 'list') return data
  if (kind === 'cursor' ? !validCursorPage(meta, data.length) : !validPage(meta)) throw new Error()
  return {data, meta}
}

async function decode(response: Response, kind: RequestOptions['response']): Promise<unknown> {
  if (kind === 'pdf' || kind === 'attachment') return download(response, kind)
  let envelope: unknown
  if (kind === 'void') {
    const text = await response.text()
    if (!text) return
    envelope = JSON.parse(text)
  } else {
    envelope = await response.json()
  }
  if (!isRecord(envelope) || envelope.success !== true) throw new Error()
  if (envelope.message !== undefined && typeof envelope.message !== 'string') throw new Error()
  if (kind === 'void') return
  const {data, meta} = envelope
  if (kind === 'page' || kind === 'cursor' || kind === 'list') return collection(kind, data, meta)
  if (!isRecord(data) && !(Array.isArray(data) && data.every(isRecord))) throw new Error()
  return data
}

async function attemptRequest<T>(
  fetcher: typeof fetch,
  url: string,
  request: ReturnType<typeof prepareRequest>,
  kind: RequestOptions['response'],
  attempt: number,
  onResponse: AccountingKitRequestOptions['onResponse'],
): Promise<T> {
  const {init, secrets} = request
  let response: Response
  try {
    response = await fetcher(url, {...init, headers: new Headers(init.headers)})
  } catch {
    throw new AccountingKitError('AccountingKit request failed', 0, 'NETWORK_ERROR', null)
  }
  if (init.signal?.aborted) {
    void response.body?.cancel().catch(() => {})
    init.signal.throwIfAborted()
  }
  const {headers, status} = response
  const requestId = safeId(headers.get('x-request-id'), secrets) ?? null
  const replayed = headers.get('idempotent-replayed')
  const retryAfterSeconds = parseRetryAfter(headers.get('retry-after'))
  observe(onResponse, {
    status,
    requestId,
    attempt,
    retryAfterSeconds,
    idempotentReplayed: replayed === 'true' ? true : replayed === 'false' ? false : null,
  })
  let body: unknown
  try {
    // Injected fetch implementations may return a stream unconnected to the request signal.
    if (init.signal && response.body) {
      response = new Response(
        response.body.pipeThrough(new TransformStream(), {signal: init.signal}),
        {headers, status},
      )
    }
    if (response.ok) return (await decode(response, kind)) as T
    body = await response.json()
  } catch {
    if (response.ok)
      throw new AccountingKitError(
        'Invalid AccountingKit response',
        status,
        'INVALID_RESPONSE',
        requestId,
      )
  }
  throw responseError(status, requestId, retryAfterSeconds, body, secrets)
}

function retryDelay(error: AccountingKitError, attempt: number): number | undefined {
  if (
    error.retryable === false ||
    (!TRANSIENT_STATUS.has(error.status) && !(error.status === 0 && error.code === 'NETWORK_ERROR'))
  )
    return
  if (
    error.details?.reason === 'write_outcome_pending' ||
    error.details?.reason === 'write_outcome_unknown'
  )
    return
  const seconds = Math.max(error.retryAfterSeconds ?? 0, error.details?.retry_after_seconds ?? 0)
  const reset = error.details?.retry_at ? Date.parse(error.details.retry_at) - Date.now() : 0
  const backoff = 100 * 2 ** (attempt - 1)
  return Math.max(seconds * 1000, reset) + Math.ceil(backoff * (0.5 + Math.random() * 0.5))
}

export async function sendRequest<T>(
  fetcher: typeof fetch,
  url: string,
  apiKey: string,
  controls: ReturnType<typeof requestControls>,
  options: RequestOptions,
): Promise<T> {
  const {signal, maxRetries, onResponse} = controls
  const retries = !options.method || options.method === 'GET' ? maxRetries : 0
  const timeout = controls.timeoutMs ?? (retries ? 30_000 : undefined)
  const deadline = timeout === undefined ? Infinity : performance.now() + timeout
  const controller = signal || timeout !== undefined ? new AbortController() : undefined
  const abort = () => controller?.abort()
  const interrupted = () =>
    signal?.aborted
      ? new AccountingKitError('AccountingKit request aborted', 0, 'ABORTED', null)
      : new AccountingKitError('AccountingKit request timed out', 0, 'TIMEOUT', null)
  const check = () => {
    if (signal?.aborted || performance.now() >= deadline) throw interrupted()
  }
  check()
  let request
  try {
    request = prepareRequest(apiKey, options, controller?.signal)
  } catch {
    throw new AccountingKitError('Invalid AccountingKit request', 0, 'INVALID_REQUEST', null)
  }
  check()
  if (!controller) return attemptRequest<T>(fetcher, url, request, options.response, 1, onResponse)
  const stopped = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(interrupted()), {once: true})
  })
  signal?.addEventListener('abort', abort, {once: true})
  const timer =
    timeout === undefined ? undefined : setTimeout(abort, Math.ceil(deadline - performance.now()))
  try {
    for (let attempt = 1; ; attempt++) {
      check()
      try {
        const result = await Promise.race([
          attemptRequest<T>(fetcher, url, request, options.response, attempt, onResponse),
          stopped,
        ])
        check()
        return result
      } catch (error) {
        check()
        if (!(error instanceof AccountingKitError) || attempt > retries) throw error
        const wait = retryDelay(error, attempt)
        if (wait === undefined || performance.now() + wait >= deadline) throw error
        await Promise.race([delay(wait, undefined, {signal: controller.signal}), stopped])
      }
    }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
