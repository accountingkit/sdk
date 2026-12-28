import type {AccountingKitClient, ListResourcesResult} from './index.js'
import {resourcePages, type ReadPage, type ResourcePageOptions} from './pagination.js'
import {AccountingKitError} from './response-errors.js'
import type {ResourceFor, ResourceTypeMap} from './resource-types/index.js'
import type {AccountingResourceType} from './types.js'

type Row<R extends AccountingResourceType> = ResourceTypeMap[R]['response']

export type InvoiceLookup =
  | {kind: 'found'; invoice: Row<'invoices'>}
  | {kind: 'cache_miss'}
  | {kind: 'ambiguous'; count: number}

async function findInvoice(
  client: AccountingKitClient,
  connectionId: string,
  field: 'external_reference' | 'number',
  value: string,
): Promise<InvoiceLookup> {
  const key = value.trim()
  if (!key) throw new TypeError('An invoice reference or number is required')
  const {data, meta} = await client
    .withOptions({maxRetries: 0})
    .listResources(connectionId, 'invoices', {
      [field]: key,
      limit: 2,
    })
  const count = meta.total_records
  if (
    !Number.isSafeInteger(count) ||
    data.length !== Math.min(count, 2) ||
    data.some(row => row.resource_type !== 'invoices' || row[field] !== key)
  )
    throw new AccountingKitError('Invalid invoice lookup', 200, 'INVALID_RESPONSE', null)
  if (count > 1) return {kind: 'ambiguous', count}
  const invoice = data[0]
  if (!invoice) return {kind: 'cache_miss'}
  return {kind: 'found', invoice: invoice as Row<'invoices'>}
}

interface ResourceMethods<R extends AccountingResourceType> {
  list(query?: ResourceTypeMap[R]['list']): Promise<ListResourcesResult<Row<R>>>
  /**
   * Process each page before requesting the next. Breaking or throwing leaves that page unacknowledged.
   * Keep the inclusive cutoff fixed, even on resume. Advance the timestamp only after the whole run
   * succeeds. Overlap runs, upsert by connection, resource and provider ID, and periodically reconcile
   * without a cutoff to catch missing or late timestamps and rows moved during traversal.
   */
  pages(options: ResourcePageOptions<R>): AsyncGenerator<Row<R>[], void, unknown>
  get(resourceId: string): Promise<Row<R>>
  /** Live by default. Positive maxAgeSeconds permits a fresh cached record where supported. */
  getByProviderId(providerId: string, options?: {maxAgeSeconds?: number}): Promise<Row<R>>
  search(query: ResourceTypeMap[R]['search']): Promise<Row<R>[]>
  create(input: ResourceTypeMap[R]['create'], idempotencyKey: string): Promise<Row<R>>
  update(
    resourceId: string,
    input: ResourceTypeMap[R]['update'],
    idempotencyKey: string,
  ): Promise<Row<R>>
  delete(resourceId: string, idempotencyKey: string): Promise<ResourceTypeMap[R]['delete']>
}

type Unsupported<R> = {
  [K in 'create' | 'update' | 'delete']: R extends ResourceFor<K> ? never : K
}['create' | 'update' | 'delete']

export type ConnectionResource<R extends AccountingResourceType> = R extends AccountingResourceType
  ? Omit<ResourceMethods<R>, Unsupported<R>>
  : never

export interface AccountingKitConnection {
  /** Lookups only inspect the cache. A miss never implies a write or a deletion. */
  invoices: ConnectionResource<'invoices'> & {
    findByReference(reference: string): Promise<InvoiceLookup>
    findByNumber(number: string): Promise<InvoiceLookup>
  }
  contacts: ConnectionResource<'contacts'>
  payments: ConnectionResource<'payments'>
  resource<R extends AccountingResourceType>(resource: R): ConnectionResource<R>
}

export function bindConnection(
  client: AccountingKitClient,
  connectionId: string,
  read: ReadPage,
  signal?: AbortSignal,
): AccountingKitConnection {
  function resource<R extends AccountingResourceType>(type: R): ConnectionResource<R>
  function resource<R extends AccountingResourceType>(type: R): ResourceMethods<R> {
    return {
      list: query =>
        client.listResources(connectionId, type, query) as Promise<ListResourcesResult<Row<R>>>,
      pages: options => resourcePages(read, type, signal, options),
      get: id => client.getResource(connectionId, type, id) as Promise<Row<R>>,
      getByProviderId: (id, options) =>
        client.getResourceByProviderId(connectionId, type, id, options) as Promise<Row<R>>,
      search: query => client.searchResources(connectionId, type, query) as Promise<Row<R>[]>,
      create: (input, key) =>
        client.createResource(connectionId, type, input, key) as Promise<Row<R>>,
      update: (id, input, key) =>
        client.updateResource(connectionId, type, id, input, key) as Promise<Row<R>>,
      delete: (id, key) =>
        client.deleteResource(connectionId, type, id, key) as Promise<ResourceTypeMap[R]['delete']>,
    }
  }
  return {
    resource,
    invoices: {
      ...resource('invoices'),
      findByReference: value => findInvoice(client, connectionId, 'external_reference', value),
      findByNumber: value => findInvoice(client, connectionId, 'number', value),
    },
    contacts: resource('contacts'),
    payments: resource('payments'),
  }
}
