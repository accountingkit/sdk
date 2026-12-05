export type AccountingEnvironmentMode = 'test' | 'live'

export type AccountingProviderName =
  | 'xero'
  | 'quickbooks_online'
  | 'sage_intacct'
  | 'freshbooks'
  | 'wave'
  | 'netsuite'
  | 'sandbox'

export type AccountingResourceType =
  | 'organizations'
  | 'contacts'
  | 'items'
  | 'invoices'
  | 'credit_notes'
  | 'overpayments'
  | 'prepayments'
  | 'quotes'
  | 'payments'
  | 'purchase_orders'
  | 'bills'
  | 'bill_payments'
  | 'expenses'
  | 'accounts'
  | 'tax_rates'
  | 'tracking_categories'
  | 'branding_themes'

export type OperationState =
  | 'queued'
  | 'running'
  | 'retrying'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'dead_letter'

export type AutomationRecipe =
  | 'contact.upsert'
  | 'item.upsert'
  | 'quote.draft'
  | 'quote.accept_and_create_invoice'
  | 'invoice.create'
  | 'invoice.record_payment'
  | 'purchase_order.create'
  | 'bill.create'
  | 'bill.record_payment'
  | 'expense.create'
  | 'document.fetch'

export type ConnectionStatus = 'pending' | 'active' | 'action_required' | 'disconnected'

export type AttachmentParentResourceType = 'invoices' | 'quotes' | 'purchase_orders' | 'bills'

export type CustomerWebhookEventType =
  | 'connection.created'
  | 'connection.updated'
  | 'connection.disconnected'
  | 'sync.completed'
  | 'invoice.updated'
  | 'invoice.payment_changed'
  | 'invoice.paid'
  | 'invoice.due_soon'
  | 'invoice.overdue'
  | 'quote.updated'
  | 'quote.status_changed'
  | 'automation.succeeded'
  | 'automation.failed'

export type PaginationMeta = {
  current_page: number
  limit: number
  total_records: number
  total_pages: number
}

export type FinancialReportType =
  | 'profit_and_loss'
  | 'balance_sheet'
  | 'cash_flow'
  | 'trial_balance'
  | 'aged_receivables'
  | 'aged_payables'

export type ReportBasis = 'accrual' | 'cash'

export type ComparativeTimeframe = 'month' | 'quarter' | 'year'

export interface CreateApiConnectSessionRequest {
  provider: AccountingProviderName
  external_account_id: string
  redirect_uri: string
  provider_app_id?: string
  account_id?: string
  retention_mode: 'cached' | 'zero'
  reports?: FinancialReportType[]
  attachments?: boolean
  metadata: Record<string, unknown>
}

export interface CreateSandboxConnectionRequest {
  external_account_id?: string
  retention_mode?: 'cached' | 'zero'
  metadata?: Record<string, unknown>
}

export interface ConnectSessionResponse {
  connect_session_id: string
  connect_url: string
  expires_at: string
}

export interface AccountingConnectionResponse {
  connection_id: string
  environment: AccountingEnvironmentMode
  provider: AccountingProviderName
  provider_app_id: string | null
  external_account_id: string
  provider_tenant_id: string | null
  provider_tenant_name: string | null
  status: ConnectionStatus
  scopes: string[]
  short_code: string | null
  last_synced_at: string | null
  sync_status: string
  retention_mode: 'cached' | 'zero'
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export type AccountingCreditType = 'accounts_receivable' | 'accounts_payable'

export interface AccountingResourceQuery {
  page: number
  limit: number
  status?: string
  number?: string
  external_reference?: string
  credit_type?: AccountingCreditType
}

export interface AccountingResourceResponse {
  id: string
  provider_id: string
  connection_id: string
  resource_type: AccountingResourceType
  external_reference: string | null
  number: string | null
  status: string | null
  data: Record<string, unknown>
  provider_updated_at: string | null
  synced_at: string
  source: 'provider' | 'cache'
}

export interface TrackingCategoryResponse extends AccountingResourceResponse {
  resource_type: 'tracking_categories'
  data: {
    category_type: 'tracking' | 'class' | 'department' | 'location' | 'project'
    dimension_id: string
    name: string
    status: 'active' | 'archived' | 'unknown'
    options: Array<{
      id: string
      remote_id: string
      name: string
      status: 'active' | 'archived' | 'unknown'
    }>
  }
}

export interface UploadAttachmentRequest {
  file_name: string
  content_type: string
  content_base64: string
  include_online?: boolean
}

export interface AccountingAttachmentResponse {
  attachment_id: string
  resource_id: string
  resource_type: AttachmentParentResourceType
  provider_resource_id: string
  file_name: string
  content_type: string | null
  size_bytes: number | null
  include_online: boolean | null
}

export interface AllocateCreditNoteRequest {
  invoice_id: string
  amount: number
  date?: string
}

export interface CreditNoteAllocationResponse {
  allocation_id: string | null
  credit_note_resource_id: string
  credit_note_provider_id: string
  invoice_provider_id: string
  invoice_number: string | null
  amount: string
  currency: string | null
  date: string | null
  status: 'active' | 'deleted'
}

export interface DeleteCreditNoteAllocationResponse {
  allocation_id: string
  credit_note_resource_id: string
  credit_note_provider_id: string
  status: 'deleted'
}

export interface AutomationInput {
  connection_id: string
  recipe: AutomationRecipe
  input: Record<string, unknown>
}

export interface AccountingOperationResponse {
  operation_id: string
  connection_id: string | null
  type: string
  state: OperationState
  attempts: number
  max_attempts: number
  input: Record<string, unknown>
  result: Record<string, unknown> | null
  error: Record<string, unknown> | null
  created_at: string
  started_at: string | null
  completed_at: string | null
}

export interface CancelInvoiceResponse {
  resource: AccountingResourceResponse
  cancellation_status: 'deleted' | 'voided'
}

export interface DeleteResourceResponse {
  resource: AccountingResourceResponse | null
  deletion_status: 'deleted' | 'archived'
}

export interface CustomerWebhookEvent<
  TData extends Record<string, unknown> = Record<string, unknown>,
> {
  id: string
  type: CustomerWebhookEventType
  environment_id: string
  created_at: string
  data: TData
}

export interface ListWebhookDeliveriesQuery {
  state?: OperationState
  limit: number
}

export interface WebhookEndpointResponse {
  webhook_endpoint_id: string
  url: string
  event_types: string[]
  status: 'active' | 'disabled'
  created_at: string
  updated_at: string
}

export interface CreatedWebhookEndpointResponse extends WebhookEndpointResponse {
  signing_secret: string
}

export interface WebhookDeliveryResponse {
  delivery_id: string
  webhook_endpoint_id: string
  operation_id: string
  event_id: string
  event_type: string
  state: OperationState
  attempts: number
  response_status: number | null
  response_excerpt: string | null
  next_attempt_at: string
  delivered_at: string | null
  created_at: string
}

export type AccountingProviderAvailability = 'available' | 'coming_soon'

export interface AccountingProviderCatalogEntry {
  key: string
  display_name: string
  availability: AccountingProviderAvailability
  status: 'private_preview' | 'public_preview' | 'generally_available' | 'deprecated' | null
  capability_version: number | null
  countries: string[]
  authentication: 'oauth2' | 'api_key' | 'service_account' | 'none' | null
}

export type CanonicalAccountingResourceType =
  | 'companies'
  | 'contacts'
  | 'accounts'
  | 'tax_rates'
  | 'branding_themes'
  | 'items'
  | 'tracking_categories'
  | 'quotes'
  | 'invoices'
  | 'credit_notes'
  | 'overpayments'
  | 'prepayments'
  | 'payments'
  | 'purchase_orders'
  | 'bills'
  | 'vendor_credits'
  | 'bill_payments'
  | 'expenses'
  | 'bank_accounts'
  | 'bank_transactions'
  | 'transfers'
  | 'journal_entries'
  | 'general_ledger_transactions'
  | 'attachments'

export type AccountingReportType =
  | 'balance_sheet'
  | 'profit_and_loss'
  | 'cash_flow'
  | 'trial_balance'
  | 'aged_receivables'
  | 'aged_payables'
  | 'general_ledger'

export type AccountingCapabilityAvailability =
  | {available: true}
  | {
      available: false
      reason:
        | 'provider_unsupported'
        | 'missing_scope'
        | 'tenant_configuration'
        | 'connection_state'
        | 'accountingkit_unavailable'
      message: string
      required_scopes: string[]
    }

export type AccountingCrudOperation = 'list' | 'get' | 'create' | 'update' | 'delete'

export type AccountingAction =
  | 'archive'
  | 'restore'
  | 'submit'
  | 'authorise'
  | 'send'
  | 'accept'
  | 'decline'
  | 'convert_to_invoice'
  | 'void'
  | 'record_payment'
  | 'download_pdf'
  | 'get_online_url'
  | 'upload_attachment'

export type AccountingSyncMode = 'full' | 'incremental' | 'webhook_assisted'

export interface AccountingResourceCapability {
  resource_type: CanonicalAccountingResourceType
  operations: {key: AccountingCrudOperation; availability: AccountingCapabilityAvailability}[]
  actions: {key: AccountingAction; availability: AccountingCapabilityAvailability}[]
  sync_modes: AccountingSyncMode[]
  webhook_events: string[]
  supported_filters: string[]
}

export interface AccountingReportCapability {
  report_type: AccountingReportType
  availability: AccountingCapabilityAvailability
  supported_parameters: string[]
}

export interface AccountingCapabilityManifest {
  connection_id: string
  provider: string
  manifest_version: number
  evaluated_at: string
  expires_at: string | null
  resources: AccountingResourceCapability[]
  reports: AccountingReportCapability[]
}

export interface ProfitAndLossQuery {
  from_date: string
  to_date: string
  basis: ReportBasis
}

export interface BalanceSheetQuery {
  as_of_date: string
  basis: ReportBasis
  periods?: number
  timeframe?: ComparativeTimeframe
}

export interface CashFlowQuery {
  from_date: string
  to_date: string
}

export interface TrialBalanceQuery {
  as_of_date: string
  basis: ReportBasis
}

export interface AgedReportQuery {
  as_of_date: string
  contact_id?: string
}

export interface AccountingReportCell {
  value: string
  attributes: {id: string; value: string}[]
}

export interface AccountingReportRow {
  type: 'header' | 'section' | 'row' | 'summary'
  title: string | null
  cells: AccountingReportCell[]
  rows: AccountingReportRow[]
}

export interface FinancialStatementColumn {
  key: string
  label: string
  start_date: string | null
  end_date: string | null
}

export interface FinancialStatementPeriod {
  from_date: string | null
  to_date: string | null
  as_of_date: string | null
  periods: number | null
  timeframe: ComparativeTimeframe | null
}

export interface FinancialStatementValue {
  column_key: string
  amount: string | null
  raw_value: string
}

export interface FinancialStatementRow {
  type: 'row' | 'summary'
  label: string
  account_id: string | null
  contact_id: string | null
  values: FinancialStatementValue[]
  attributes: {id: string; value: string}[]
}

export interface FinancialStatementSection {
  title: string | null
  rows: FinancialStatementRow[]
  sections: FinancialStatementSection[]
  summary: FinancialStatementRow | null
}

export interface FinancialStatementBody {
  name: string
  titles: string[]
  reported_date: string
  columns: FinancialStatementColumn[]
  sections: FinancialStatementSection[]
  totals: FinancialStatementRow[]
  rows: AccountingReportRow[]
}

interface FinancialReportEnvelopeBase {
  connection_id: string
  provider: AccountingProviderName
  currency: string
  fetched_at: string
  source: 'provider'
  period: FinancialStatementPeriod
  report: FinancialStatementBody
}

export interface ProfitAndLossResponse extends FinancialReportEnvelopeBase {
  report_type: 'profit_and_loss'
  from_date: string
  to_date: string
  basis: ReportBasis
}

export interface BalanceSheetResponse extends FinancialReportEnvelopeBase {
  report_type: 'balance_sheet'
  as_of_date: string
  basis: ReportBasis
  periods: number | null
  timeframe: ComparativeTimeframe | null
}

export interface CashFlowResponse extends FinancialReportEnvelopeBase {
  report_type: 'cash_flow'
  from_date: string
  to_date: string
  basis: 'cash'
  source_report: string | null
}

export interface TrialBalanceResponse extends FinancialReportEnvelopeBase {
  report_type: 'trial_balance'
  as_of_date: string
  basis: ReportBasis
}

export interface AgedReceivablesResponse extends FinancialReportEnvelopeBase {
  report_type: 'aged_receivables'
  as_of_date: string
  basis: 'accrual'
  contact_id: string | null
}

export interface AgedPayablesResponse extends FinancialReportEnvelopeBase {
  report_type: 'aged_payables'
  as_of_date: string
  basis: 'accrual'
  contact_id: string | null
}

export type FinancialReportResponse =
  | ProfitAndLossResponse
  | BalanceSheetResponse
  | CashFlowResponse
  | TrialBalanceResponse
  | AgedReceivablesResponse
  | AgedPayablesResponse

export type McpPermissionPreset = 'read_only' | 'read_write'

export interface CreateMcpTokenRequest {
  name: string
  permission_preset?: McpPermissionPreset
  allowed_resources?: AccountingResourceType[] | null
  expires_in_days?: number | null
}

export interface McpTokenResponse {
  mcp_token_id: string
  connection_id: string
  environment: AccountingEnvironmentMode
  name: string
  permission_preset: McpPermissionPreset
  allowed_resources: AccountingResourceType[] | null
  prefix: string
  last_four: string
  endpoint_url: string
  expires_at: string | null
  last_used_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface CreatedMcpTokenResponse extends McpTokenResponse {
  secret: string
}
