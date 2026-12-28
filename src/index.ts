import type {
  PennylaneReadAction,
  PennylaneWriteAction,
  PennylaneSync,
  NetSuiteRead,
  NetSuiteWrite,
  OdooRead,
  SageIntacctRead,
  SageIntacctWrite,
  HoldedRead,
  OdooWrite,
  HoldedWrite,
  RilletWebhookStatus,
  ZohoBooksReadAction,
  ZohoBooksWebhookSecret,
  ZohoBooksWebhookStatus,
  ZohoBooksWriteAction,
  AccountingAttachmentResponse,
  AccountingCapabilityManifest,
  AccountingConnectionResponse,
  AccountingOperationResponse,
  AccountingProviderCatalogEntry,
  AccountingResourceQuery,
  AccountingResourceResponse,
  AccountingResourceType,
  AgedPayablesResponse,
  AgedReceivablesResponse,
  AgedReportQuery,
  AllocateCreditNoteRequest,
  ApiAccessResponse,
  AttachmentParentResourceType,
  AutomationInput,
  BalanceSheetQuery,
  BalanceSheetResponse,
  CancelInvoiceResponse,
  CashFlowQuery,
  CashFlowResponse,
  ConnectSessionResponse,
  CreateMcpTokenRequest,
  CreateSandboxConnectionRequest,
  CreatedMcpTokenResponse,
  CreatedWebhookEndpointResponse,
  CreditNoteAllocationResponse,
  CustomerWebhookEvent,
  CustomerWebhookEventType,
  DeleteCreditNoteAllocationResponse,
  DeleteResourceResponse,
  ListWebhookDeliveriesQuery,
  McpTokenResponse,
  PaginationMeta,
  ProfitAndLossQuery,
  ProfitAndLossResponse,
  TrackingCategoryResponse,
  TrialBalanceQuery,
  TrialBalanceResponse,
  UploadAttachmentRequest,
  WebhookEndpointResponse,
  WebhookDeliveryResponse,
} from './types.js'
import {
  sageAccountingFunctions,
  type SageAccountingRead,
  type SageAccountingWrite,
  type SageAccountingChanges,
} from './sage-accounting.js'
export type * from './sage-accounting.js'
import {fortnoxFunctions, type FortnoxRead, type FortnoxWrite} from './fortnox.js'
export type * from './fortnox.js'
import type {CampfireProposal, CampfireWrite} from './campfire.js'
export type * from './campfire.js'
import {createHmac, timingSafeEqual} from 'node:crypto'

import {waitForOperation, type WaitForOperationOptions} from './operations.js'
export type {WaitForOperationOptions} from './operations.js'
import {bindConnection, type AccountingKitConnection} from './connection.js'
import type {CreateApiConnectSessionInput} from './resource-types/index.js'
export type {AccountingKitConnection, ConnectionResource, InvoiceLookup} from './connection.js'
export type * from './resource-types/index.js'
export type {ResourcePageOptions} from './pagination.js'

import {AccountingKitError, isRecord as isPlainRecord} from './response-errors.js'
import {
  requestControls,
  sendRequest,
  type AccountingKitRequestOptions,
  type RequestOptions,
} from './transport.js'

export {AccountingKitError, type AccountingKitErrorDetails} from './response-errors.js'
export type {AccountingKitRequestOptions, AccountingKitResponseMetadata} from './transport.js'

const DIGITS_ONLY_RE = /^\d+$/
const SIGNATURE_HEX_RE = /^[a-f\d]{64}$/i
const TRAILING_SLASH_RE = /\/$/
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ISO_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/

const CUSTOMER_WEBHOOK_EVENT_TYPES: Record<CustomerWebhookEventType, true> = {
  'connection.created': true,
  'connection.updated': true,
  'connection.disconnected': true,
  'sync.completed': true,
  'acumatica.push': true,
  'invoice.updated': true,
  'invoice.payment_changed': true,
  'invoice.paid': true,
  'invoice.due_soon': true,
  'invoice.overdue': true,
  'quote.updated': true,
  'quote.status_changed': true,
  'automation.succeeded': true,
  'automation.failed': true,
}

function parseCustomerWebhookEvent<TData extends Record<string, unknown>>(
  value: unknown,
): CustomerWebhookEvent<TData> {
  if (!isPlainRecord(value)) {
    throw new AccountingKitError('Invalid AccountingKit webhook payload', 400, 'BAD_REQUEST', null)
  }
  const id = typeof value.id === 'string' ? value.id.trim() : ''
  const type = typeof value.type === 'string' ? value.type : ''
  const environmentId = typeof value.environment_id === 'string' ? value.environment_id : ''
  const createdAt = typeof value.created_at === 'string' ? value.created_at : ''
  if (
    !id ||
    id.length > 255 ||
    !Object.hasOwn(CUSTOMER_WEBHOOK_EVENT_TYPES, type) ||
    !UUID_RE.test(environmentId) ||
    !ISO_TIMESTAMP_RE.test(createdAt) ||
    Number.isNaN(Date.parse(createdAt)) ||
    !isPlainRecord(value.data)
  ) {
    throw new AccountingKitError('Invalid AccountingKit webhook payload', 400, 'BAD_REQUEST', null)
  }
  return {
    id,
    type: type as CustomerWebhookEventType,
    environment_id: environmentId,
    created_at: createdAt,
    data: value.data as TData,
  }
}

export interface AccountingKitClientOptions extends AccountingKitRequestOptions {
  apiKey: string
  baseUrl?: string
  fetch?: typeof fetch
}

type ResourceResponse<T extends AccountingResourceType> = T extends 'tracking_categories'
  ? TrackingCategoryResponse
  : AccountingResourceResponse

export interface ListResourcesResult<
  T extends AccountingResourceResponse = AccountingResourceResponse,
> {
  data: T[]
  meta: PaginationMeta
}

export interface WebhookEndpointInput {
  url: string
  event_types: CustomerWebhookEventType[]
}

export interface VerifyWebhookOptions {
  /** Maximum accepted difference from the signed Unix timestamp. Defaults to five minutes. */
  toleranceSeconds?: number
  /** Override the current time for deterministic verification and tests. */
  now?: Date
}

export const ACCOUNTINGKIT_WEBHOOK_EVENT_HEADER = 'AccountingKit-Event'
export const ACCOUNTINGKIT_WEBHOOK_SIGNATURE_HEADER = 'AccountingKit-Signature'

function webhookBodyBytes(body: string | Uint8Array): Uint8Array {
  return typeof body === 'string' ? Buffer.from(body, 'utf8') : body
}

function parseWebhookSignature(header: string): {timestamp: number; signatures: string[]} | null {
  let timestamp: number | null = null
  const signatures: string[] = []
  for (const part of header.split(',')) {
    const separator = part.indexOf('=')
    if (separator < 1) continue
    const key = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (key === 't' && DIGITS_ONLY_RE.test(value)) timestamp = Number(value)
    if (key === 'v1' && SIGNATURE_HEX_RE.test(value)) signatures.push(value.toLowerCase())
  }
  return timestamp === null || !Number.isSafeInteger(timestamp) || signatures.length === 0
    ? null
    : {timestamp, signatures}
}

export function verifyWebhookSignature(
  body: string | Uint8Array,
  signatureHeader: string,
  signingSecret: string,
  options: VerifyWebhookOptions = {},
): boolean {
  if (!signingSecret) return false
  const parsed = parseWebhookSignature(signatureHeader)
  if (!parsed) return false
  const tolerance = options.toleranceSeconds ?? 300
  if (!Number.isSafeInteger(tolerance) || tolerance < 0) return false
  const nowSeconds = Math.floor((options.now ?? new Date()).getTime() / 1000)
  if (Math.abs(nowSeconds - parsed.timestamp) > tolerance) return false
  const expected = createHmac('sha256', signingSecret)
    .update(String(parsed.timestamp))
    .update('.')
    .update(webhookBodyBytes(body))
    .digest()
  return parsed.signatures.some(signature => {
    const received = Buffer.from(signature, 'hex')
    return received.length === expected.length && timingSafeEqual(received, expected)
  })
}

export function constructWebhookEvent<
  TData extends Record<string, unknown> = Record<string, unknown>,
>(
  body: string | Uint8Array,
  signatureHeader: string,
  signingSecret: string,
  options?: VerifyWebhookOptions,
): CustomerWebhookEvent<TData> {
  if (!verifyWebhookSignature(body, signatureHeader, signingSecret, options)) {
    throw new AccountingKitError(
      'Invalid AccountingKit webhook signature',
      401,
      'UNAUTHORIZED',
      null,
    )
  }
  const text = typeof body === 'string' ? body : Buffer.from(body).toString('utf8')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new AccountingKitError('Invalid AccountingKit webhook payload', 400, 'BAD_REQUEST', null)
  }
  return parseCustomerWebhookEvent<TData>(parsed)
}

type ProviderPdfAction =
  | 'invoice.download_pdf'
  | 'credit_note.download_pdf'
  | 'quote.download_pdf'
  | 'purchase_order.download_pdf'
  | 'payment.download_pdf'
  | 'sales_receipt.download_pdf'
  | 'refund_receipt.download_pdf'

export type ProviderAction =
  | ProviderPdfAction
  | 'invoice.get_online_url'
  | 'quote.get_online_url'
  | 'invoice.email'
  | 'quote.email'
  | 'organization.get_deep_link'

function queryString<T extends object>(query: T): string {
  const values = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) values.set(key, String(value))
  }
  const encoded = values.toString()
  return encoded ? `?${encoded}` : ''
}

export class AccountingKitClient {
  readonly #apiKey: string
  readonly #baseUrl: string
  readonly #fetcher: typeof fetch
  readonly #controls: ReturnType<typeof requestControls>

  constructor(options: AccountingKitClientOptions) {
    if (!options.apiKey.trim()) throw new TypeError('apiKey is required')
    this.#apiKey = options.apiKey
    this.#baseUrl = (options.baseUrl ?? 'https://api.accountingkit.dev').replace(
      TRAILING_SLASH_RE,
      '',
    )
    this.#fetcher = options.fetch ?? fetch
    this.#controls = requestControls(options)
  }

  withOptions(options: AccountingKitRequestOptions): AccountingKitClient {
    return new AccountingKitClient({
      ...this.#controls,
      ...options,
      apiKey: this.#apiKey,
      baseUrl: this.#baseUrl,
      fetch: this.#fetcher,
    })
  }

  connection(connectionId: string): AccountingKitConnection {
    return bindConnection(
      this,
      connectionId,
      (resource, query, signal) => {
        const path = this.resourcePath(connectionId, resource) + queryString(query)
        return this.withOptions({signal}).request(path, {response: 'cursor'})
      },
      this.#controls.signal,
    )
  }

  async getMe(): Promise<ApiAccessResponse> {
    return this.request('/v1/me')
  }

  async listProviders(): Promise<AccountingProviderCatalogEntry[]> {
    return this.request('/v1/providers', {response: 'list'})
  }

  async createConnectSession(input: CreateApiConnectSessionInput): Promise<ConnectSessionResponse> {
    return this.request('/v1/connect-sessions', {method: 'POST', body: input})
  }

  async createSandboxConnection(
    input: CreateSandboxConnectionRequest = {},
  ): Promise<AccountingConnectionResponse> {
    return this.request('/v1/connections/sandbox', {method: 'POST', body: input})
  }

  async listConnections(): Promise<AccountingConnectionResponse[]> {
    return this.request('/v1/connections', {response: 'list'})
  }

  async disconnectConnection(connectionId: string): Promise<void> {
    await this.request(`/v1/connections/${encodeURIComponent(connectionId)}`, {
      method: 'DELETE',
      response: 'void',
    })
  }

  async syncConnection(
    connectionId: string,
    idempotencyKey: string,
    scope: 'invoices' | 'quotes' | 'bills' | 'all' = 'invoices',
    emitInvoiceSnapshots = false,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/sync`, {
      method: 'POST',
      body: {scope, emit_invoice_snapshots: emitInvoiceSnapshots},
      idempotencyKey,
    })
  }

  async listResources<T extends AccountingResourceType>(
    connectionId: string,
    resourceType: T,
    query: Partial<AccountingResourceQuery> = {},
  ): Promise<ListResourcesResult<ResourceResponse<T>>> {
    const path = this.resourcePath(connectionId, resourceType) + queryString(query)
    return this.request(path, {response: 'page'})
  }

  listTrackingCategories(
    connectionId: string,
    query: Partial<Pick<AccountingResourceQuery, 'page' | 'limit' | 'status'>> = {},
  ): Promise<ListResourcesResult<TrackingCategoryResponse>> {
    return this.listResources(connectionId, 'tracking_categories', query)
  }

  getTrackingCategory(connectionId: string, providerId: string): Promise<TrackingCategoryResponse> {
    return this.getResourceByProviderId(connectionId, 'tracking_categories', providerId)
  }

  searchTrackingCategories(
    connectionId: string,
    query: {
      name?: string
      number?: string
      external_reference?: string
      status?: string
      provider_id?: string
      page?: number
    },
  ): Promise<TrackingCategoryResponse[]> {
    return this.searchResources(connectionId, 'tracking_categories', query)
  }

  async listPennylaneChanges<T = unknown>(
    connectionId: string,
    query: {sync: PennylaneSync; after?: string; limit?: number},
  ): Promise<{
    changes: {version: string; provider_id: string; data: T}[]
    next_cursor: string
    has_more: boolean
  }> {
    return this.request(
      '/v1/connections/' +
        encodeURIComponent(connectionId) +
        '/pennylane/changes' +
        queryString(query),
    )
  }
  async getPennylaneActions(connectionId: string): Promise<{
    actions: (PennylaneReadAction | PennylaneWriteAction)[]
    syncs: Partial<Record<PennylaneSync, {hours: number; scope: string}>>
    definitions: Partial<
      Record<
        PennylaneReadAction | PennylaneWriteAction,
        {
          input: Record<string, unknown>
          scope: string
          confirmation_required: boolean
          write: boolean
        }
      >
    >
  }> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/pennylane/actions`)
  }
  async readPennylane<T = unknown>(
    connectionId: string,
    input: {action: PennylaneReadAction; input?: Record<string, unknown>},
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/pennylane/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writePennylane(
    connectionId: string,
    input: {action: PennylaneWriteAction; input: Record<string, unknown>; confirm: true},
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/pennylane/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }

  async getZohoBooksActions(connectionId: string): Promise<{
    actions: (ZohoBooksReadAction | ZohoBooksWriteAction)[]
    hourly_sync: string[]
    definitions: Partial<
      Record<
        ZohoBooksReadAction | ZohoBooksWriteAction,
        {fields: string[]; required: string[]; confirmation_required: boolean; write: boolean}
      >
    >
  }> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/actions`)
  }
  async readZohoBooks<T = unknown>(
    connectionId: string,
    input: {action: ZohoBooksReadAction; input?: Record<string, unknown>},
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeZohoBooks(
    connectionId: string,
    input: {action: ZohoBooksWriteAction; input: Record<string, unknown>; confirm?: true},
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async getZohoBooksWebhook(connectionId: string): Promise<ZohoBooksWebhookStatus> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/webhook`)
  }
  async createZohoBooksWebhookSecret(connectionId: string): Promise<ZohoBooksWebhookSecret> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/webhook`, {
      method: 'POST',
    })
  }
  async deleteZohoBooksWebhook(connectionId: string): Promise<void> {
    await this.request(`/v1/connections/${encodeURIComponent(connectionId)}/zoho-books/webhook`, {
      method: 'DELETE',
      response: 'void',
    })
  }

  async getRilletWebhook(connectionId: string): Promise<RilletWebhookStatus> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/rillet/webhook`)
  }
  async saveRilletWebhookToken(connectionId: string, token: string): Promise<RilletWebhookStatus> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/rillet/webhook`, {
      method: 'PUT',
      body: {token},
    })
  }
  async deleteRilletWebhook(connectionId: string): Promise<void> {
    await this.request(`/v1/connections/${encodeURIComponent(connectionId)}/rillet/webhook`, {
      method: 'DELETE',
      response: 'void',
    })
  }

  sageAccounting(connectionId: string) {
    return sageAccountingFunctions(this, connectionId)
  }

  async listSageAccountingChanges(
    connectionId: string,
    query: {after?: string; limit?: number} = {},
  ): Promise<SageAccountingChanges> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/sage-accounting/changes` +
        queryString(query),
    )
  }

  async readSageAccounting<T = unknown>(
    connectionId: string,
    input: SageAccountingRead,
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/sage-accounting/read`,
      {method: 'POST', body: input},
    )
  }

  async writeSageAccounting(
    connectionId: string,
    input: SageAccountingWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/sage-accounting/write`,
      {method: 'POST', body: input, idempotencyKey},
    )
  }

  async readSageIntacct<T = unknown>(
    connectionId: string,
    input: SageIntacctRead,
  ): Promise<{data: T; has_more: boolean; next_cursor: string | null}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/sage-intacct/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeSageIntacct(
    connectionId: string,
    input: SageIntacctWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/sage-intacct/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async readOdoo<T = unknown>(
    connectionId: string,
    input: OdooRead,
  ): Promise<{data: T; has_more: boolean; next_cursor: string | null}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/odoo/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeOdoo(
    connectionId: string,
    input: OdooWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/odoo/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async readNetSuite<T = unknown>(
    connectionId: string,
    input: NetSuiteRead,
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/netsuite/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeNetSuite(
    connectionId: string,
    input: NetSuiteWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/netsuite/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async readHolded<T = unknown>(
    connectionId: string,
    input: HoldedRead,
  ): Promise<{data: T; has_more: boolean; next_cursor: string | null}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/holded/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeHolded(
    connectionId: string,
    input: HoldedWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/holded/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async authorizeSevdesk(connectToken: string, apiToken: string): Promise<{connection_id: string}> {
    return this.request('/v1/connect-sessions/sevdesk', {
      method: 'POST',
      body: {connect_token: connectToken, api_token: apiToken},
    })
  }

  async readSevdesk<T = unknown>(
    connectionId: string,
    input: {path: string; version?: string; query?: Record<string, string>},
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/sevdesk/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeSevdesk(
    connectionId: string,
    input: {
      method: 'GET' | 'POST' | 'PUT' | 'DELETE'
      path: string
      version?: string
      query?: Record<string, string>
      body?: Record<string, unknown>
    },
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/sevdesk/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async readAcumatica<T = unknown>(
    connectionId: string,
    input: {
      path: string
      endpoint?: string
      version?: string
      query?: Partial<
        Record<'$top' | '$skip' | '$select' | '$expand' | '$custom' | '$filter', string>
      >
    },
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/acumatica/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeAcumatica(
    connectionId: string,
    input: {
      method: 'POST' | 'PUT' | 'DELETE'
      endpoint?: string
      version?: string
      condition?: 'create' | 'update'
      path: string
      query?: Partial<
        Record<'$top' | '$skip' | '$select' | '$expand' | '$custom' | '$filter', string>
      >
      body?: Record<string, unknown>
    },
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/acumatica/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  fortnox(connectionId: string) {
    return fortnoxFunctions(this, connectionId)
  }

  async readFortnox<T = unknown>(
    connectionId: string,
    input: FortnoxRead,
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/fortnox/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeFortnox(
    connectionId: string,
    input: FortnoxWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/fortnox/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async readMoneybird<T = unknown>(
    connectionId: string,
    input: {path: string; query?: Record<string, string>},
  ): Promise<{data: T; has_more: boolean}> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/moneybird/read`, {
      method: 'POST',
      body: input,
    })
  }
  async writeMoneybird(
    connectionId: string,
    input: {
      method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'
      path: string
      query?: Partial<Record<'contact_id' | 'start_date' | 'product_id', string>>
      body?: Record<string, unknown>
    },
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/moneybird/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async writeCampfire(
    connectionId: string,
    input: CampfireWrite,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/campfire/write`, {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }
  async getCampfireWrite(connectionId: string, operationId: string): Promise<CampfireProposal> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/campfire/writes/${encodeURIComponent(operationId)}`,
    )
  }
  async getCapabilities(connectionId: string): Promise<AccountingCapabilityManifest> {
    return this.request(`/v1/connections/${encodeURIComponent(connectionId)}/capabilities`)
  }

  async getProfitAndLoss(
    connectionId: string,
    query: Omit<ProfitAndLossQuery, 'basis'> & {basis?: ProfitAndLossQuery['basis']},
  ): Promise<ProfitAndLossResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/profit-and-loss${queryString(query)}`,
    )
  }

  async getBalanceSheet(
    connectionId: string,
    query: Omit<BalanceSheetQuery, 'basis'> & {basis?: BalanceSheetQuery['basis']},
  ): Promise<BalanceSheetResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/balance-sheet${queryString(query)}`,
    )
  }

  async getCashFlow(connectionId: string, query: CashFlowQuery): Promise<CashFlowResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/cash-flow${queryString(query)}`,
    )
  }

  async getTrialBalance(
    connectionId: string,
    query: Omit<TrialBalanceQuery, 'basis'> & {basis?: TrialBalanceQuery['basis']},
  ): Promise<TrialBalanceResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/trial-balance${queryString(query)}`,
    )
  }

  async getAgedReceivables(
    connectionId: string,
    query: AgedReportQuery,
  ): Promise<AgedReceivablesResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/aged-receivables${queryString(query)}`,
    )
  }

  async getAgedPayables(
    connectionId: string,
    query: AgedReportQuery,
  ): Promise<AgedPayablesResponse> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/reports/aged-payables${queryString(query)}`,
    )
  }

  async getResource<T extends AccountingResourceType>(
    connectionId: string,
    resourceType: T,
    resourceId: string,
  ): Promise<ResourceResponse<T>> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}`,
    )
  }

  async getResourceByProviderId<T extends AccountingResourceType>(
    connectionId: string,
    resourceType: T,
    providerId: string,
    options: {maxAgeSeconds?: number} = {},
  ): Promise<ResourceResponse<T>> {
    const query = options.maxAgeSeconds ? `?max_age_seconds=${options.maxAgeSeconds}` : ''
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/by-provider-id/${encodeURIComponent(providerId)}${query}`,
    )
  }

  async searchResources<T extends AccountingResourceType>(
    connectionId: string,
    resourceType: T,
    query: Record<string, unknown>,
  ): Promise<ResourceResponse<T>[]> {
    return this.request(`${this.resourcePath(connectionId, resourceType)}/search`, {
      method: 'POST',
      response: 'list',
      body: query,
    })
  }

  async createResource(
    connectionId: string,
    resourceType: AccountingResourceType,
    input: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<AccountingResourceResponse> {
    return this.request(this.resourcePath(connectionId, resourceType), {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }

  async updateResource(
    connectionId: string,
    resourceType: AccountingResourceType,
    resourceId: string,
    input: Record<string, unknown>,
    idempotencyKey: string,
  ): Promise<AccountingResourceResponse> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}`,
      {method: 'PATCH', body: input, idempotencyKey},
    )
  }

  async deleteResource(
    connectionId: string,
    resourceType: AccountingResourceType,
    resourceId: string,
    idempotencyKey: string,
  ): Promise<DeleteResourceResponse> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}`,
      {method: 'DELETE', idempotencyKey},
    )
  }

  async allocateCreditNote(
    connectionId: string,
    resourceId: string,
    input: AllocateCreditNoteRequest,
    idempotencyKey: string,
  ): Promise<CreditNoteAllocationResponse> {
    return this.request(
      `${this.resourcePath(connectionId, 'credit_notes')}/${encodeURIComponent(resourceId)}/allocations`,
      {method: 'POST', body: input, idempotencyKey},
    )
  }

  async deleteCreditNoteAllocation(
    connectionId: string,
    resourceId: string,
    allocationId: string,
    idempotencyKey: string,
  ): Promise<DeleteCreditNoteAllocationResponse> {
    return this.request(
      `${this.resourcePath(connectionId, 'credit_notes')}/${encodeURIComponent(resourceId)}/allocations/${encodeURIComponent(allocationId)}`,
      {method: 'DELETE', idempotencyKey},
    )
  }

  async listAttachments(
    connectionId: string,
    resourceType: AttachmentParentResourceType,
    resourceId: string,
  ): Promise<AccountingAttachmentResponse[]> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}/attachments`,
      {response: 'list'},
    )
  }

  async uploadAttachment(
    connectionId: string,
    resourceType: AttachmentParentResourceType,
    resourceId: string,
    input: UploadAttachmentRequest,
    idempotencyKey: string,
  ): Promise<AccountingAttachmentResponse> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}/attachments`,
      {method: 'POST', body: input, idempotencyKey},
    )
  }

  async downloadAttachment(
    connectionId: string,
    resourceType: AttachmentParentResourceType,
    resourceId: string,
    attachmentId: string,
  ): Promise<{bytes: ArrayBuffer; contentType: string}> {
    return this.request(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}/attachments/${encodeURIComponent(attachmentId)}`,
      {response: 'attachment'},
    )
  }

  async runAutomation(
    input: AutomationInput,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request('/v1/automations', {
      method: 'POST',
      body: input,
      idempotencyKey,
    })
  }

  async getOperation(operationId: string): Promise<AccountingOperationResponse> {
    return this.request(`/v1/operations/${encodeURIComponent(operationId)}`)
  }

  /** Polls only GET /operations. Terminal failures are returned for inspection. */
  waitForOperation(
    operationId: string,
    options: WaitForOperationOptions = {},
  ): Promise<AccountingOperationResponse> {
    return waitForOperation(this, operationId, this.#controls, options)
  }

  async replayOperation(
    operationId: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/operations/${encodeURIComponent(operationId)}/replay`, {
      method: 'POST',
      body: {reason},
      idempotencyKey,
    })
  }

  async replayWebhookDelivery(
    deliveryId: string,
    reason: string,
    idempotencyKey: string,
  ): Promise<AccountingOperationResponse> {
    return this.request(`/v1/webhook-deliveries/${encodeURIComponent(deliveryId)}/replay`, {
      method: 'POST',
      body: {reason},
      idempotencyKey,
    })
  }

  async listWebhookDeliveries(
    query: Partial<ListWebhookDeliveriesQuery> = {},
  ): Promise<WebhookDeliveryResponse[]> {
    return this.request(`/v1/webhook-deliveries${queryString(query)}`, {response: 'list'})
  }

  async cancelInvoice(
    connectionId: string,
    resourceId: string,
    idempotencyKey: string,
    reason?: string,
  ): Promise<CancelInvoiceResponse> {
    return this.request(
      `${this.resourcePath(connectionId, 'invoices')}/${encodeURIComponent(resourceId)}/cancel`,
      {method: 'POST', body: reason ? {reason} : {}, idempotencyKey},
    )
  }

  async cancelInvoiceByProviderId(
    connectionId: string,
    providerId: string,
    idempotencyKey: string,
    reason?: string,
  ): Promise<CancelInvoiceResponse> {
    return this.request(
      `${this.resourcePath(connectionId, 'invoices')}/by-provider-id/${encodeURIComponent(providerId)}/cancel`,
      {method: 'POST', body: reason ? {reason} : {}, idempotencyKey},
    )
  }

  async listWebhookEndpoints(): Promise<WebhookEndpointResponse[]> {
    return this.request('/v1/webhook-endpoints', {response: 'list'})
  }

  async createWebhookEndpoint(
    input: WebhookEndpointInput,
  ): Promise<CreatedWebhookEndpointResponse> {
    return this.request('/v1/webhook-endpoints', {method: 'POST', body: input})
  }

  async disableWebhookEndpoint(webhookEndpointId: string): Promise<void> {
    await this.request(`/v1/webhook-endpoints/${encodeURIComponent(webhookEndpointId)}`, {
      method: 'DELETE',
      response: 'void',
    })
  }

  async providerAction<T>(
    connectionId: string,
    action: Exclude<ProviderAction, ProviderPdfAction>,
    resourceId?: string,
    options?: {providerId?: string; email?: string},
  ): Promise<T> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/provider-actions/${action}`,
      {
        method: 'POST',
        body: {
          ...(resourceId ? {resource_id: resourceId} : {}),
          ...(options?.providerId ? {provider_id: options.providerId} : {}),
          ...(options?.email ? {email: options.email} : {}),
        },
      },
    )
  }

  async getOnlineQuoteUrl(
    connectionId: string,
    resourceId: string,
  ): Promise<{url: string; kind: 'online_quote' | 'deep_link'}> {
    return this.providerAction(connectionId, 'quote.get_online_url', resourceId)
  }

  async emailInvoice(
    connectionId: string,
    resourceId: string,
    options?: {email?: string},
  ): Promise<{sent: true; resource_id: string; provider_id: string}> {
    return this.providerAction(connectionId, 'invoice.email', resourceId, options)
  }

  async emailQuote(
    connectionId: string,
    resourceId: string,
    options?: {email?: string},
  ): Promise<{sent: true; resource_id: string; provider_id: string}> {
    return this.providerAction(connectionId, 'quote.email', resourceId, options)
  }

  async downloadProviderPdf(
    connectionId: string,
    action: ProviderPdfAction,
    resourceId: string,
  ): Promise<ArrayBuffer> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/provider-actions/${action}`,
      {method: 'POST', response: 'pdf', body: {resource_id: resourceId}},
    )
  }

  async downloadProviderPdfByProviderId(
    connectionId: string,
    action: ProviderPdfAction,
    providerId: string,
  ): Promise<ArrayBuffer> {
    return this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/provider-actions/${action}`,
      {method: 'POST', response: 'pdf', body: {provider_id: providerId}},
    )
  }

  async listMcpTokens(connectionId: string): Promise<McpTokenResponse[]> {
    return this.request<McpTokenResponse[]>(
      `/v1/connections/${encodeURIComponent(connectionId)}/mcp-tokens`,
      {response: 'list'},
    )
  }

  async createMcpToken(
    connectionId: string,
    input: CreateMcpTokenRequest,
  ): Promise<CreatedMcpTokenResponse> {
    return this.request<CreatedMcpTokenResponse>(
      `/v1/connections/${encodeURIComponent(connectionId)}/mcp-tokens`,
      {method: 'POST', body: input},
    )
  }

  async revokeMcpToken(connectionId: string, mcpTokenId: string): Promise<void> {
    await this.request(
      `/v1/connections/${encodeURIComponent(connectionId)}/mcp-tokens/${encodeURIComponent(mcpTokenId)}`,
      {method: 'DELETE', response: 'void'},
    )
  }

  private resourcePath(connectionId: string, resourceType: AccountingResourceType): string {
    return `/v1/connections/${encodeURIComponent(connectionId)}/${resourceType}`
  }

  private request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    return sendRequest(this.#fetcher, this.#baseUrl + path, this.#apiKey, this.#controls, options)
  }
}

export type * from './types.js'
