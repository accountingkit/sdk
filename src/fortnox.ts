import type {AccountingKitClient} from './index.js'
import type {AccountingOperationResponse} from './types.js'

export interface FortnoxRead {
  path: string
  query?: Record<string, string>
}
export interface FortnoxWrite extends FortnoxRead {
  method: 'POST' | 'PUT' | 'DELETE'
  body?: Record<string, unknown>
}
export interface FortnoxContext {
  read<T = unknown>(request: FortnoxRead): Promise<{data: T; has_more: boolean}>
  write(request: FortnoxWrite, idempotencyKey: string): Promise<AccountingOperationResponse>
  pages<T = unknown>(request: FortnoxRead, collection: string): AsyncIterable<T[]>
}

type Page = Record<string, unknown> & {MetaInformation?: Record<string, unknown>}

async function* numberedPages<T>(
  client: AccountingKitClient,
  connectionId: string,
  request: FortnoxRead,
  collection: string,
) {
  let page = Number(request.query?.page ?? 1)
  if (!Number.isSafeInteger(page) || page < 1) throw new RangeError('Invalid Fortnox page')
  for (;;) {
    const {data, has_more} = await client.readFortnox<Page>(connectionId, {
      path: request.path,
      query: {...request.query, page: String(page)},
    })
    const items = data?.[collection]
    const meta = data?.MetaInformation
    const total = Number(meta?.['@TotalPages'])
    if (
      !Array.isArray(items) ||
      Number(meta?.['@CurrentPage']) !== page ||
      !Number.isSafeInteger(total) ||
      total < 0 ||
      has_more !== page < total ||
      (has_more && !items.length)
    )
      throw new Error('Invalid Fortnox collection page')
    yield {items: items as T[], nextPage: has_more ? page + 1 : null}
    if (!has_more) return
    page++
  }
}

export function fortnoxFunctions(client: AccountingKitClient, connectionId: string) {
  const context: FortnoxContext = {
    read: <T>(request: FortnoxRead) => client.readFortnox<T>(connectionId, request),
    write: (request, key) => client.writeFortnox(connectionId, request, key),
    async *pages<T>(request: FortnoxRead, collection: string) {
      for await (const page of numberedPages<T>(client, connectionId, request, collection))
        yield page.items
    },
  }
  return {
    ...context,
    action<Input, Output>(handler: (fortnox: FortnoxContext, input: Input) => Promise<Output>) {
      return (input: Input) => handler(context, input)
    },
    async sync<T>(options: {
      request: FortnoxRead
      collection: string
      onPage: (items: T[], fortnox: FortnoxContext) => Promise<void>
      checkpoint?: (nextPage: number | null) => Promise<void>
    }) {
      let count = 0
      for await (const page of numberedPages<T>(
        client,
        connectionId,
        options.request,
        options.collection,
      )) {
        await options.onPage(page.items, context)
        await options.checkpoint?.(page.nextPage)
        count += page.items.length
      }
      return {count}
    },
  }
}
