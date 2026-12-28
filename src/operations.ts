import {setTimeout as delay} from 'node:timers/promises'
import type {AccountingKitClient} from './index.js'
import {checkAbort, combinedSignal} from './pagination.js'
import {AccountingKitError} from './response-errors.js'
import {requestControls, type AccountingKitRequestOptions} from './transport.js'
import type {AccountingOperationResponse} from './types.js'

export interface WaitForOperationOptions {
  /** Total budget across GETs, read retries and sleeps. Defaults to the client timeout or 60s. */
  timeoutMs?: number
  /** Minimum delay between polls, in milliseconds. Defaults to 1000. */
  intervalMs?: number
  /** Maximum operation reads, excluding any explicitly enabled transport retries. Defaults to 60. */
  maxPolls?: number
  signal?: AbortSignal
}

function finished(operation: AccountingOperationResponse, operationId: string) {
  if (operation.operation_id === operationId) {
    switch (operation.state) {
      case 'succeeded':
      case 'failed':
      case 'dead_letter':
      case 'cancelled':
        return true
      case 'queued':
      case 'running':
      case 'retrying':
        return false
    }
  }
  throw new AccountingKitError('Invalid operation response', 200, 'INVALID_RESPONSE', null)
}

function retryDelayMs({state, error}: AccountingOperationResponse) {
  // The worker persists the original delay on failure and retains the error when claiming a retry.
  if (state !== 'retrying') return 0
  const retryAt = typeof error?.retry_at === 'string' ? Date.parse(error.retry_at) : NaN
  if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now())
  const seconds = error?.retry_after_seconds
  return typeof seconds === 'number' && Number.isFinite(seconds) ? seconds * 1000 : 0
}

export async function waitForOperation(
  client: AccountingKitClient,
  operationId: string,
  controls: AccountingKitRequestOptions,
  {
    intervalMs = 1000,
    maxPolls = 60,
    timeoutMs = controls.timeoutMs ?? 60_000,
    signal,
  }: WaitForOperationOptions,
): Promise<AccountingOperationResponse> {
  requestControls({timeoutMs})
  if (!Number.isSafeInteger(maxPolls) || maxPolls < 1) throw new RangeError('Invalid poll budget')
  if (!Number.isSafeInteger(intervalMs) || intervalMs < 1)
    throw new RangeError('Invalid poll interval')
  const stop = combinedSignal(controls.signal, signal)
  const deadline = performance.now() + timeoutMs
  const remaining = () => {
    checkAbort(stop)
    const ms = Math.ceil(deadline - performance.now())
    if (ms < 1) throw new AccountingKitError('Operation wait timed out', 0, 'TIMEOUT', null)
    return ms
  }
  for (let poll = 1; ; poll++) {
    let retryAfter = 0
    const operation = await client
      .withOptions({
        signal: stop,
        timeoutMs: Math.min(remaining(), controls.timeoutMs ?? timeoutMs),
        onResponse(metadata) {
          retryAfter = (metadata.retryAfterSeconds ?? 0) * 1000
          return controls.onResponse?.(metadata)
        },
      })
      .getOperation(operationId)
    remaining()
    if (finished(operation, operationId)) return operation
    if (operation.error?.reason === 'write_outcome_unknown')
      throw new AccountingKitError(
        'Reconcile the unknown write outcome',
        200,
        'WRITE_OUTCOME_UNKNOWN',
        null,
        undefined,
        undefined,
        false,
        {reason: 'write_outcome_unknown'},
      )
    if (poll >= maxPolls)
      throw new AccountingKitError('Operation poll budget exceeded', 0, 'POLL_LIMIT', null)
    const wait = Math.max(intervalMs, retryAfter, retryDelayMs(operation))
    if (wait >= remaining())
      throw new AccountingKitError('Next poll exceeds the operation deadline', 0, 'TIMEOUT', null)
    try {
      await delay(wait, undefined, {signal: stop})
    } catch (error) {
      checkAbort(stop)
      throw error
    }
  }
}
