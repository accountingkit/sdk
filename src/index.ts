import type {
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
  AttachmentParentResourceType,
  AutomationInput,
  BalanceSheetQuery,
  BalanceSheetResponse,
  CancelInvoiceResponse,
  CashFlowQuery,
  CashFlowResponse,
  ConnectSessionResponse,
  CreateApiConnectSessionRequest,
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
import {createHmac, timingSafeEqual} from 'node:crypto'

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

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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

interface SuccessEnvelope<T> {
  success: true
  message: string
  data: T
}

interface PaginatedEnvelope<T> extends SuccessEnvelope<T[]> {
  meta: PaginationMeta
}

interface ErrorEnvelope {
  success: false
  code?: string
  message?: string
}

export interface AccountingKitClientOptions {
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

export type ProviderAction =
  | 'invoice.download_pdf'
  | 'quote.download_pdf'
  | 'purchase_order.download_pdf'
  | 'invoice.get_online_url'
  | 'quote.get_online_url'
  | 'invoice.email'
  | 'quote.email'
  | 'organization.get_deep_link'

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  idempotencyKey?: string
}

export class AccountingKitError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string | undefined,
    public readonly requestId: string | null,
  ) {
    super(message)
    this.name = 'AccountingKitError'
  }
}

function queryString<T extends object>(query: T): string {
  const values = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) values.set(key, String(value))
  }
  const encoded = values.toString()
  return encoded ? `?${encoded}` : ''
}

export class AccountingKitClient {
  private readonly apiKey: string
  private readonly baseUrl: string
  private readonly fetcher: typeof fetch

  constructor(options: AccountingKitClientOptions) {
    if (!options.apiKey.trim()) throw new TypeError('apiKey is required')
    this.apiKey = options.apiKey
    this.baseUrl = (options.baseUrl ?? 'https://api.accountingkit.dev').replace(
      TRAILING_SLASH_RE,
      '',
    )
    this.fetcher = options.fetch ?? fetch
  }

  async listProviders(): Promise<AccountingProviderCatalogEntry[]> {
    return this.request('/v1/providers')
  }

  async createConnectSession(
    input: CreateApiConnectSessionRequest,
  ): Promise<ConnectSessionResponse> {
    return this.request('/v1/connect-sessions', {method: 'POST', body: input})
  }

  async createSandboxConnection(
    input: CreateSandboxConnectionRequest = {},
  ): Promise<AccountingConnectionResponse> {
    return this.request('/v1/connections/sandbox', {method: 'POST', body: input})
  }

  async listConnections(): Promise<AccountingConnectionResponse[]> {
    return this.request('/v1/connections')
  }

  async disconnectConnection(connectionId: string): Promise<void> {
    await this.request(`/v1/connections/${encodeURIComponent(connectionId)}`, {method: 'DELETE'})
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
    const envelope = await this.requestEnvelope<PaginatedEnvelope<ResourceResponse<T>>>(path)
    return {data: envelope.data, meta: envelope.meta}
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
    query: {name?: string; status?: string; provider_id?: string; page?: number},
  ): Promise<TrackingCategoryResponse[]> {
    return this.searchResources(connectionId, 'tracking_categories', query)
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
    const response = await this.fetchResponse(
      `${this.resourcePath(connectionId, resourceType)}/${encodeURIComponent(resourceId)}/attachments/${encodeURIComponent(attachmentId)}`,
      {method: 'GET'},
    )
    return {
      bytes: await response.arrayBuffer(),
      contentType: response.headers.get('content-type') ?? 'application/octet-stream',
    }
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
    return this.request(`/v1/webhook-deliveries${queryString(query)}`)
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
    return this.request('/v1/webhook-endpoints')
  }

  async createWebhookEndpoint(
    input: WebhookEndpointInput,
  ): Promise<CreatedWebhookEndpointResponse> {
    return this.request('/v1/webhook-endpoints', {method: 'POST', body: input})
  }

  async disableWebhookEndpoint(webhookEndpointId: string): Promise<void> {
    await this.request(`/v1/webhook-endpoints/${encodeURIComponent(webhookEndpointId)}`, {
      method: 'DELETE',
    })
  }

  async providerAction<T>(
    connectionId: string,
    action: Exclude<
      ProviderAction,
      'invoice.download_pdf' | 'quote.download_pdf' | 'purchase_order.download_pdf'
    >,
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
    action: 'invoice.download_pdf' | 'quote.download_pdf' | 'purchase_order.download_pdf',
    resourceId: string,
  ): Promise<ArrayBuffer> {
    const response = await this.fetchResponse(
      `/v1/connections/${encodeURIComponent(connectionId)}/provider-actions/${action}`,
      {method: 'POST', body: {resource_id: resourceId}},
    )
    return response.arrayBuffer()
  }

  async downloadProviderPdfByProviderId(
    connectionId: string,
    action: 'invoice.download_pdf' | 'quote.download_pdf' | 'purchase_order.download_pdf',
    providerId: string,
  ): Promise<ArrayBuffer> {
    const response = await this.fetchResponse(
      `/v1/connections/${encodeURIComponent(connectionId)}/provider-actions/${action}`,
      {method: 'POST', body: {provider_id: providerId}},
    )
    return response.arrayBuffer()
  }

  async listMcpTokens(connectionId: string): Promise<McpTokenResponse[]> {
    return this.request<McpTokenResponse[]>(
      `/v1/connections/${encodeURIComponent(connectionId)}/mcp-tokens`,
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
    await this.requestEnvelope(
      `/v1/connections/${encodeURIComponent(connectionId)}/mcp-tokens/${encodeURIComponent(mcpTokenId)}`,
      {method: 'DELETE'},
    )
  }

  private resourcePath(connectionId: string, resourceType: AccountingResourceType): string {
    return `/v1/connections/${encodeURIComponent(connectionId)}/${resourceType}`
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const envelope = await this.requestEnvelope<SuccessEnvelope<T>>(path, options)
    return envelope.data
  }

  private async requestEnvelope<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.fetchResponse(path, options)
    return (await response.json()) as T
  }

  private async fetchResponse(path: string, options: RequestOptions): Promise<Response> {
    const headers = new Headers({
      Accept: 'application/json',
      Authorization: `Bearer ${this.apiKey}`,
    })
    if (options.body !== undefined) headers.set('Content-Type', 'application/json')
    if (options.idempotencyKey) headers.set('Idempotency-Key', options.idempotencyKey)

    const response = await this.fetcher(`${this.baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    if (response.ok) return response

    let error: ErrorEnvelope | undefined
    try {
      error = (await response.json()) as ErrorEnvelope
    } catch {
      error = undefined
    }
    throw new AccountingKitError(
      error?.message ?? `AccountingKit request failed with status ${response.status}`,
      response.status,
      error?.code,
      response.headers.get('x-request-id'),
    )
  }
}

export type * from './types.js'
