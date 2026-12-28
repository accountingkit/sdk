import type {AccountingKitClient} from './index.js'
import type {AccountingOperationResponse, AccountingResourceResponse} from './types.js'

export interface SageAccountingRead {
  path: string
  query?: Record<string, string>
}
export type SageAccountingWrite = {path: string} & (
  | {method: 'POST' | 'PUT'; body: Record<string, unknown>}
  | {method: 'DELETE'; body?: never}
)
export type SageAccountingChange = Pick<
  AccountingResourceResponse,
  'id' | 'resource_type' | 'provider_id' | 'external_reference' | 'number' | 'status' | 'data'
> & {version: string}
export interface SageAccountingChanges {
  changes: SageAccountingChange[]
  next_cursor: string
  has_more: boolean
}
export interface SageAccountingContext {
  read<T = unknown>(request: SageAccountingRead): Promise<{data: T; has_more: boolean}>
  write(request: SageAccountingWrite, idempotencyKey: string): Promise<AccountingOperationResponse>
  pages<T = unknown>(request: SageAccountingRead): AsyncIterable<T[]>
}

export function sageAccountingFunctions(client: AccountingKitClient, connectionId: string) {
  const context: SageAccountingContext = {
    read: <T>(request: SageAccountingRead) => client.readSageAccounting<T>(connectionId, request),
    write: (request, idempotencyKey) =>
      client.writeSageAccounting(connectionId, request, idempotencyKey),
    async *pages<T>(request: SageAccountingRead) {
      let page = Number(request.query?.page ?? 1)
      if (!Number.isSafeInteger(page) || page < 1) throw new RangeError('Invalid Sage page')
      for (; ; page++) {
        const {data, has_more} = await client.readSageAccounting<{$items: T[]; $page?: number}>(
          connectionId,
          {
            path: request.path,
            query: {...request.query, page: String(page)},
          },
        )
        if (
          !Array.isArray(data.$items) ||
          (data.$page !== undefined && data.$page !== page) ||
          (has_more && (!data.$items.length || data.$page === undefined))
        )
          throw new Error('Invalid Sage collection page')
        yield data.$items
        if (!has_more) return
      }
    },
  }
  return {
    ...context,
    action<Input, Output>(handler: (sage: SageAccountingContext, input: Input) => Promise<Output>) {
      return (input: Input) => handler(context, input)
    },
    async sync(options: {
      after?: string
      limit?: number
      onChange: (change: SageAccountingChange, sage: SageAccountingContext) => Promise<void>
      checkpoint?: (cursor: string) => Promise<void>
    }) {
      let after = options.after ?? '0'
      let count = 0
      for (;;) {
        const {changes, has_more, next_cursor} = await client.listSageAccountingChanges(
          connectionId,
          {after, limit: options.limit},
        )
        if (!changes.length) {
          if (has_more) throw new Error('Empty Sage change page')
          return {cursor: after, count}
        }
        let previous = after
        for (const change of changes) {
          if (!/^[1-9][0-9]*$/.test(change.version) || BigInt(change.version) <= BigInt(previous))
            throw new Error('Invalid Sage change order')
          previous = change.version
        }
        if (previous !== next_cursor) throw new Error('Invalid Sage cursor')
        for (const change of changes) await options.onChange(change, context)
        await options.checkpoint?.(next_cursor)
        count += changes.length
        after = next_cursor
        if (!has_more) return {cursor: after, count}
      }
    },
  }
}
