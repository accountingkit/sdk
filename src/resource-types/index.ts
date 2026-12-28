import type {
  AccountingCreditType,
  AccountingResourceQuery,
  AccountingResourceType,
  CreateApiConnectSessionRequest,
  DeleteResourceResponse,
} from '../types.js'
import type {AtLeastOne} from './constraints.js'
import type {
  Deletable,
  NativeCreate,
  NativeUpdate,
  NormalizedCreate,
  NormalizedUpdate,
  SearchKeys,
} from './inputs.generated.js'
import type {ResourceRecord} from './responses.js'

type SessionDefaults = 'retention_mode' | 'metadata'
export type CreateApiConnectSessionInput = Omit<CreateApiConnectSessionRequest, SessionDefaults> &
  Partial<Pick<CreateApiConnectSessionRequest, SessionDefaults>>

type ListInput<R> = Omit<Partial<AccountingResourceQuery>, 'credit_type' | 'updated_since'> & {
  credit_type?: R extends 'credit_notes' ? AccountingCreditType : never
  /** Inclusive provider_updated_at cutoff in ISO 8601 with Z or an offset. Excludes null timestamps. */
  updated_since?: string
}

type Filters = {
  provider_id?: string
  external_reference?: string
  number?: string
  name?: string
  status?: string
  credit_type?: AccountingCreditType
}

type SearchInput<K extends keyof Filters> = AtLeastOne<Pick<Filters, K>> &
  Partial<Record<Exclude<keyof Filters, K>, never>> & {
    page?: number
    limit?: never
    updated_since?: never
  }

type NativeBody<R, Operation> = {
  provider_data: Record<string, unknown>
  credit_type?: never
  provider_entity?: R extends 'contacts'
    ? 'Customer' | 'Vendor'
    : R extends 'credit_notes'
      ? 'CreditMemo' | 'VendorCredit'
      : never
  preserve_existing?: Operation extends 'update' ? boolean : never
} & (R extends 'journal_entries' ? {external_reference: string} : {external_reference?: string})

// Exclude normalized fields even on variables. Using optional never on both sides of the union
// loses contextual typing for tuples and enum literals after an object spread.
type NativeFieldsOnly<Normalized> = Partial<
  Record<Exclude<keyof Normalized, 'external_reference'>, void>
>

// The server selects the native parser by the presence of provider_data.
type WriteInput<R, Normalized, Native> = [Normalized] extends [never]
  ? Native
  :
      | (Normalized & {
          provider_data?: never
          provider_entity?: never
          preserve_existing?: never
          credit_type?: R extends 'credit_notes' ? AccountingCreditType : never
        })
      | (Native & NativeFieldsOnly<Normalized>)

/** Operations supported by at least one provider. Check connection capabilities for actual access. */
export type ResourceTypeMap = {
  [R in AccountingResourceType]: {
    create: WriteInput<
      R,
      R extends keyof NormalizedCreate ? NormalizedCreate[R] : never,
      R extends NativeCreate ? NativeBody<R, 'create'> : never
    >
    update: WriteInput<
      R,
      R extends keyof NormalizedUpdate ? NormalizedUpdate[R] : never,
      R extends NativeUpdate ? NativeBody<R, 'update'> : never
    >
    response: ResourceRecord<R>
    list: ListInput<R>
    search: SearchInput<SearchKeys[R]>
    delete: R extends Deletable
      ? Omit<DeleteResourceResponse, 'resource'> & {resource: ResourceRecord<R> | null}
      : never
  }
}

export type ResourceFor<Operation extends keyof ResourceTypeMap[AccountingResourceType]> = {
  [R in AccountingResourceType]: [ResourceTypeMap[R][Operation]] extends [never] ? never : R
}[AccountingResourceType]
