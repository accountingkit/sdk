const REASONS = [
  'duplicate_external_reference',
  'reference_in_progress',
  'write_outcome_pending',
  'write_outcome_unknown',
  'daily_limit',
  'provider_cooldown',
  'minute_budget',
  'concurrency',
  'token_refresh_rate_limited',
] as const

export interface AccountingKitErrorDetails {
  fields?: Record<string, string[]>
  reason?: (typeof REASONS)[number]
  operation_id?: string
  provider_id?: string
  retry_after_seconds?: number
  retry_at?: string
}

export class AccountingKitError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | undefined,
    public readonly requestId: string | null,
    public readonly authUrl?: string,
    public readonly documentationUrl?: string,
    public readonly retryable?: boolean,
    public readonly details?: AccountingKitErrorDetails,
    public readonly retryAfterSeconds?: number,
  ) {
    super(message)
    this.name = 'AccountingKitError'
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const CREDENTIAL =
  /authorization|bearer\s|(?:acct|mcp)_(?:test|live)_|(?:ako|akr|whsec)_|(?:token|secret|signature|password|api[_-]?key|idempotency[_-]?key|code[_-]?verifier|state|code)\s*(?:[=:]|%3d)|\/connect\/|[\r\n{}]/i
const SENSITIVE_PATH =
  /(?:^|[._-])(?:password|token|secret|signature|api[_-]?key|authorization)(?:[._-]|$)/i
const IDENTIFIER = /^[\w.:@/-]{1,255}$/
const ERROR_CODE = /^[A-Z][A-Z_]{0,63}$/
const ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/
const HTTP_DATE = /^[A-Za-z]{3}, \d\d [A-Za-z]{3} \d{4} \d\d:\d\d:\d\d GMT$/
const SECONDS = /^\d+$/

function safeText(value: unknown, secrets: string[]): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    !CREDENTIAL.test(value) &&
    !secrets.some(secret => value.includes(secret))
  )
}

export function safeId(value: unknown, secrets: string[]): string | undefined {
  return safeText(value, secrets) && IDENTIFIER.test(value) ? value : undefined
}

export function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return
  if (SECONDS.test(value)) return Math.min(Number(value), Number.MAX_SAFE_INTEGER)
  if (!HTTP_DATE.test(value)) return
  const date = Date.parse(value)
  if (Number.isFinite(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000))
}

function validationFields(fields: Record<string, unknown>, secrets: string[]) {
  const entries: [string, string[]][] = []
  for (const [path, messages] of Object.entries(fields)) {
    if (!safeId(path, secrets) || SENSITIVE_PATH.test(path) || !Array.isArray(messages)) continue
    const safe = messages.filter((message): message is string => safeText(message, secrets))
    if (safe.length) entries.push([path, safe])
  }
  return entries.length ? Object.fromEntries(entries) : undefined
}

function parseDetails(value: unknown, secrets: string[]): AccountingKitErrorDetails | undefined {
  if (!isRecord(value)) return
  const details: AccountingKitErrorDetails = {}
  if (isRecord(value.fields)) {
    const fields = validationFields(value.fields, secrets)
    if (fields) details.fields = fields
  }
  const reason = REASONS.find(item => item === value.reason)
  if (reason) details.reason = reason
  const operation = safeId(value.operation_id, secrets)
  if (operation) details.operation_id = operation
  const provider = safeId(value.provider_id, secrets)
  if (provider && reason) details.provider_id = provider
  const seconds = value.retry_after_seconds
  if (typeof seconds === 'number' && Number.isSafeInteger(seconds) && seconds >= 0) {
    details.retry_after_seconds = seconds
  }
  const at = value.retry_at
  if (typeof at === 'string' && ISO_TIME.test(at) && Number.isFinite(Date.parse(at)))
    details.retry_at = at
  return Object.keys(details).length ? details : undefined
}

export function responseError(
  status: number,
  requestId: string | null,
  retryAfter: number | undefined,
  body: unknown,
  secrets: string[],
): AccountingKitError {
  const error = isRecord(body) && body.success === false ? body : {}
  const details = parseDetails(error.details, secrets)
  return new AccountingKitError(
    safeText(error.message, secrets) && !error.debug
      ? error.message
      : `AccountingKit request failed with status ${status}`,
    status,
    safeText(error.code, secrets) && ERROR_CODE.test(error.code) ? error.code : undefined,
    requestId,
    error.auth_url === 'https://accountingkit.dev/auth.md' ? error.auth_url : undefined,
    error.documentation_url === 'https://docs.accountingkit.dev/docs/quickstart'
      ? error.documentation_url
      : undefined,
    typeof error.retryable === 'boolean' ? error.retryable : undefined,
    details,
    retryAfter ?? details?.retry_after_seconds,
  )
}
