import {AccountingKitError, isRecord} from './response-errors.js'
import type {ResourceTypeMap} from './resource-types/index.js'
import type {
  AccountingResourceQuery,
  AccountingResourceType,
  CursorPaginationMeta,
} from './types.js'

export type ResourcePageOptions<R extends AccountingResourceType> = Omit<
  ResourceTypeMap[R]['list'],
  'page'
> & {
  page?: never
  maxPages: number
  /** Resume with the same connection, resource and filters, including the exact updated_since. */
  cursor?: string
  signal?: AbortSignal
  /** Called on the next iteration after the page succeeds. Null marks a completed traversal. */
  checkpoint?: (nextCursor: string | null) => void | Promise<void>
}

type CursorQuery = Omit<AccountingResourceQuery, 'page'> & {pagination: 'cursor'; cursor?: string}
export type ReadPage = <R extends AccountingResourceType>(
  resource: R,
  query: CursorQuery,
  signal?: AbortSignal,
) => Promise<{data: ResourceTypeMap[R]['response'][]; meta: CursorPaginationMeta}>

export function validCursorPage(meta: unknown, length: number): boolean {
  if (!isRecord(meta)) return false
  const {limit, has_more, next_cursor} = meta
  if (
    typeof limit !== 'number' ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    length > limit
  )
    return false
  return has_more === true
    ? length > 0 && typeof next_cursor === 'string' && /^[A-Za-z0-9_-]{1,512}$/.test(next_cursor)
    : has_more === false && next_cursor === null
}

export function combinedSignal(parent?: AbortSignal, signal?: AbortSignal) {
  return parent && signal ? AbortSignal.any([parent, signal]) : (parent ?? signal)
}

export function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted)
    throw new AccountingKitError('AccountingKit request aborted', 0, 'ABORTED', null)
}

export function resourcePages<R extends AccountingResourceType>(
  read: ReadPage,
  resource: R,
  parent: AbortSignal | undefined,
  options: ResourcePageOptions<R>,
) {
  const {maxPages, limit = 100, signal, checkpoint, page: numberedPage} = options
  const {status, number, external_reference, updated_since, credit_type} = options
  const filters = {status, number, external_reference, updated_since, credit_type}
  let cursor = options.cursor
  const stop = combinedSignal(parent, signal)
  return iterate()

  async function* iterate() {
    if (numberedPage !== undefined) throw new TypeError('Cursor traversal cannot use a page number')
    if (!Number.isSafeInteger(maxPages) || maxPages < 1) throw new RangeError('Invalid page budget')
    if (!Number.isInteger(limit) || limit < 1 || limit > 100)
      throw new RangeError('Invalid page limit')
    for (let page = 0; page < maxPages; page++) {
      checkAbort(stop)
      const {data, meta} = await read(
        resource,
        {...filters, pagination: 'cursor', limit, cursor},
        stop,
      )
      if (meta.limit !== limit || meta.next_cursor === cursor)
        throw new AccountingKitError('Invalid cursor page', 200, 'INVALID_RESPONSE', null)
      // Returning or throwing from a for-await loop skips the checkpoint for the suspended yield.
      yield data
      checkAbort(stop)
      await checkpoint?.(meta.next_cursor)
      checkAbort(stop)
      if (!meta.has_more) return
      cursor = meta.next_cursor
    }
    throw new RangeError('Page budget exceeded. Resume from the last saved cursor.')
  }
}
