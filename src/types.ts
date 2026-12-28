export type AccountingEnvironmentMode = 'test' | 'live'

export interface ApiAccessResponse {
  organization_id: string
  environment_id: string
  environment: AccountingEnvironmentMode
  permissions: {
    create_connection: boolean
    create_sandbox: boolean
    provider_operations: boolean
  }
  plan: {
    name: 'free' | 'indie' | 'starter' | 'growth' | 'scale' | null
    status: 'trial' | 'active' | 'suspended' | 'ended' | null
    connection_limit: number
  }
}

export type AccountingProviderName =
  | 'xero'
  | 'quickbooks_online'
  | 'sage_intacct'
  | 'sage_accounting'
  | 'freshbooks'
  | 'wave'
  | 'zoho_books'
  | 'sevdesk'
  | 'acumatica'
  | 'fortnox'
  | 'moneybird'
  | 'pennylane'
  | 'exact_online'
  | 'netsuite'
  | 'freeagent'
  | 'business_central'
  | 'campfire'
  | 'myob'
  | 'odoo'
  | 'holded'
  | 'dualentry'
  | 'rillet'
  | 'lexware_office'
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
  | 'bank_accounts'
  | 'journal_entries'
  | 'sales_receipts'
  | 'refund_receipts'
  | 'deposits'
  | 'transfers'
  | 'sales_orders'
  | 'recurring_invoices'

export type PennylaneReadAction =
  | 'get-analytical-general-ledger-export'
  | 'get-bank-account'
  | 'get-category-group'
  | 'get-category'
  | 'get-company-customer'
  | 'get-current-user-profile'
  | 'get-customer-invoice'
  | 'get-customer'
  | 'get-fec-export'
  | 'get-general-ledger-export'
  | 'get-individual-customer'
  | 'get-journal'
  | 'get-ledger-account'
  | 'get-ledger-entry-line'
  | 'get-ledger-entry'
  | 'get-product'
  | 'get-purchase-request'
  | 'get-quote'
  | 'get-sepa-mandate'
  | 'get-supplier-invoice'
  | 'get-supplier'
  | 'get-transaction'
  | 'get-trial-balance'
  | 'list-bank-accounts'
  | 'list-bank-establishments'
  | 'list-billing-subscriptions'
  | 'list-categories'
  | 'list-category-group-categories'
  | 'list-category-groups'
  | 'list-customer-categories'
  | 'list-customer-changes'
  | 'list-customer-contacts'
  | 'list-customer-invoice-appendices'
  | 'list-customer-invoice-categories'
  | 'list-customer-invoice-changes'
  | 'list-customer-invoice-custom-header-fields'
  | 'list-customer-invoice-line-sections'
  | 'list-customer-invoice-lines'
  | 'list-customer-invoice-matched-transactions'
  | 'list-customer-invoice-payments'
  | 'list-customer-invoice-templates'
  | 'list-customer-invoices'
  | 'list-customers'
  | 'list-fiscal-years'
  | 'list-gocardless-mandates'
  | 'list-journals'
  | 'list-ledger-accounts'
  | 'list-ledger-entries'
  | 'list-ledger-entry-line-categories'
  | 'list-ledger-entry-lines-for-entry'
  | 'list-ledger-entry-lines'
  | 'list-lettered-ledger-entry-lines'
  | 'list-pa-registrations'
  | 'list-pro-account-mandates'
  | 'list-product-changes'
  | 'list-products'
  | 'list-purchase-requests'
  | 'list-quote-appendices'
  | 'list-quote-changes'
  | 'list-quote-invoice-line-sections'
  | 'list-quote-invoice-lines'
  | 'list-quotes'
  | 'list-sepa-mandates'
  | 'list-supplier-categories'
  | 'list-supplier-changes'
  | 'list-supplier-invoice-categories'
  | 'list-supplier-invoice-changes'
  | 'list-supplier-invoice-lines'
  | 'list-supplier-invoice-matched-transactions'
  | 'list-supplier-invoice-payments'
  | 'list-supplier-invoices'
  | 'list-suppliers'
  | 'list-transaction-categories'
  | 'list-transaction-changes'
  | 'list-transaction-matched-invoices'
  | 'list-transactions'
export type PennylaneWriteAction =
  | 'categorize-customer-invoice'
  | 'categorize-customer'
  | 'categorize-supplier-invoice'
  | 'categorize-supplier'
  | 'categorize-transaction'
  | 'create-analytical-general-ledger-export'
  | 'create-bank-account'
  | 'create-company-customer'
  | 'create-customer-invoice-from-quote'
  | 'create-customer-invoice'
  | 'create-fec-export'
  | 'create-general-ledger-export'
  | 'create-individual-customer'
  | 'create-journal'
  | 'create-ledger-account'
  | 'create-ledger-entry'
  | 'create-product'
  | 'create-quote'
  | 'create-sepa-mandate'
  | 'create-supplier'
  | 'create-transaction'
  | 'delete-draft-customer-invoice'
  | 'delete-sepa-mandate'
  | 'letter-ledger-entry-lines'
  | 'link-credit-note-to-customer-invoice'
  | 'link-ledger-entry-line-categories'
  | 'link-purchase-request-to-supplier-invoice'
  | 'mark-customer-invoice-paid'
  | 'match-transaction-to-customer-invoice'
  | 'match-transaction-to-supplier-invoice'
  | 'send-customer-invoice-by-email'
  | 'send-gocardless-mandate-email-request'
  | 'send-quote-by-email'
  | 'unletter-ledger-entry-lines'
  | 'unmatch-transaction-from-customer-invoice'
  | 'unmatch-transaction-from-supplier-invoice'
  | 'update-company-customer'
  | 'update-customer-invoice'
  | 'update-imported-customer-invoice'
  | 'update-individual-customer'
  | 'update-ledger-account'
  | 'update-ledger-entry'
  | 'update-product'
  | 'update-quote-status'
  | 'update-quote'
  | 'update-sepa-mandate'
  | 'update-supplier-invoice-payment-status'
  | 'update-supplier-invoice'
  | 'update-supplier'
  | 'update-transaction'
  | 'validate-supplier-invoice-accounting'
export type PennylaneSync =
  | 'bank-accounts'
  | 'bank-establishments'
  | 'billing-subscriptions'
  | 'categories'
  | 'category-groups'
  | 'customer-invoice-templates'
  | 'customer-invoices'
  | 'customers'
  | 'fiscal-years'
  | 'gocardless-mandates'
  | 'invoices'
  | 'journals'
  | 'ledger-accounts'
  | 'ledger-entries'
  | 'ledger-entry-lines'
  | 'mandate-migration-candidates'
  | 'pa-registrations'
  | 'pro-account-mandates'
  | 'products'
  | 'purchase-requests'
  | 'quotes'
  | 'sepa-mandates'
  | 'supplier-invoices'
  | 'suppliers'
  | 'transactions'
export type SageIntacctReference = {key: string} | {id: string}
export interface SageIntacctLineOptions {
  custom_fields?: Record<
    `nsp::${string}`,
    string | number | boolean | string[] | SageIntacctReference | null
  >
  dimensions?: Record<string, SageIntacctReference>
}
export interface SageIntacctJournalOptions extends SageIntacctLineOptions {
  journal_id: string
  base_location_id?: string
  reversal_date?: string
}
type SageIntacctTransaction =
  | {
      object:
        | 'accounts-receivable/invoice'
        | 'accounts-receivable/adjustment'
        | 'accounts-payable/bill'
        | 'accounts-payable/adjustment'
        | 'general-ledger/journal-entry'
    }
  | {object: 'order-entry/document' | 'purchasing/document'; document_type: string}
export type SageIntacctRead =
  | {
      action: 'list-custom-fields'
      resource_type:
        | 'contacts'
        | 'items'
        | 'accounts'
        | 'tax_rates'
        | 'quotes'
        | 'invoices'
        | 'credit_notes'
        | 'overpayments'
        | 'prepayments'
        | 'payments'
        | 'purchase_orders'
        | 'bills'
        | 'bill_payments'
        | 'expenses'
        | 'journal_entries'
    }
  | {action: 'list-dimensions'}
  | {action: 'list-dimension-values'; dimension: string; cursor?: string; limit?: number}
  | ({action: 'get-transaction'; key: string} & SageIntacctTransaction)
export type SageIntacctWrite = SageIntacctTransaction &
  (
    | {
        action: 'create-transaction'
        values: Record<string, unknown> & {lines: Array<Record<string, unknown>>}
      }
    | {action: 'update-transaction'; key: string; values: Record<string, unknown>}
  )
type OdooResource =
  | 'companies'
  | 'contacts'
  | 'items'
  | 'invoices'
  | 'bills'
  | 'credit_notes'
  | 'payments'
  | 'bill_payments'
  | 'accounts'
  | 'tax_rates'
  | 'journal_entries'
  | 'quotes'
type OdooPage = {cursor?: string; limit?: number}
type OdooSearch = {modified_since?: string; reference?: string}
export type OdooRead = {resource: OdooResource} & (
  | {action: 'read-record'; id: number; include_custom_fields?: boolean}
  | {action: 'get-record-fields'}
  | {action: 'list-custom-fields'; resource: 'contacts' | 'invoices' | 'bills' | 'credit_notes'}
  | ({action: 'count-records'} & OdooSearch)
  | ({action: 'search-records' | 'search-read-records'} & OdooSearch & OdooPage)
  | ({action: 'find-records-by-name'; name: string} & OdooPage)
)
type OdooCustomFields = {
  custom_fields?: Record<string, string | number | boolean | null | number[]>
}
type OdooContact = {name: string; email?: string; phone?: string; ref?: string} & OdooCustomFields
type OdooLine = {
  name: string
  quantity: number
  price_unit: number
  account_id: number
  tax_ids: number[]
} & OdooCustomFields
type OdooDocument = {
  partner_id: number
  invoice_date: string
  invoice_date_due?: string
  ref?: string
} & OdooCustomFields
export type OdooWrite =
  | {action: 'create-record'; resource: 'contacts'; values: OdooContact & {is_company?: boolean}}
  | {action: 'update-record'; resource: 'contacts'; id: number; values: Partial<OdooContact>}
  | {
      action: 'create-record'
      resource: 'invoices' | 'bills'
      values: OdooDocument & {lines: OdooLine[]}
    }
  | {
      action: 'update-record'
      resource: 'invoices' | 'bills' | 'credit_notes'
      id: number
      values: Partial<Omit<OdooDocument, 'ref'>> & {
        ref?: string | null
        lines?: Array<OdooLine | ({id: number} & Partial<OdooLine>)>
        remove_line_ids?: number[]
      }
    }
  | {
      action: 'create-record'
      resource: 'credit_notes'
      values: OdooDocument & {
        move_type: 'out_refund' | 'in_refund'
        reversed_entry_id?: number
        lines: OdooLine[]
      }
    }
type NetSuiteTransactionType =
  | 'invoice'
  | 'salesOrder'
  | 'estimate'
  | 'opportunity'
  | 'purchaseOrder'
  | 'vendorBill'
  | 'journalEntry'
  | 'creditMemo'
  | 'vendorCredit'
  | 'customerPayment'
  | 'vendorPayment'
  | 'customerDeposit'
  | 'cashSale'
  | 'cashRefund'
  | 'returnAuthorization'
  | 'vendorReturnAuthorization'
  | 'itemFulfillment'
  | 'itemReceipt'
  | 'expenseReport'
type NetSuiteCustomRecordType = `customrecord${string}`
export type NetSuiteRecordType =
  | NetSuiteTransactionType
  | NetSuiteCustomRecordType
  | 'customer'
  | 'vendor'
  | 'account'
  | 'inventoryItem'
  | 'nonInventorySaleItem'
  | 'nonInventoryPurchaseItem'
  | 'nonInventoryResaleItem'
  | 'serviceSaleItem'
  | 'servicePurchaseItem'
  | 'serviceResaleItem'
  | 'otherChargeSaleItem'
  | 'otherChargePurchaseItem'
  | 'otherChargeResaleItem'
export type NetSuiteRead =
  | {action: 'list-record-types'}
  | {
      action: 'describe-record'
      record_type: NetSuiteRecordType
      custom_fields_only?: boolean
      query?: string
    }
  | {action: 'get-record'; record_type: NetSuiteRecordType; id: string}
  | {
      action: 'search-records'
      record_type: NetSuiteTransactionType | NetSuiteCustomRecordType
      external_reference?: string
      number?: string
      modified_since?: string
      page?: number
    }
export type NetSuiteWrite =
  | {
      action: 'create-record'
      record_type: NetSuiteRecordType
      external_reference: string
      provider_data: Record<string, unknown>
    }
  | {
      action: 'update-record'
      record_type: NetSuiteRecordType
      id: string
      provider_data: Record<string, unknown>
      replace_sublists?: string[]
    }
  | {
      action: 'transform-record'
      record_type:
        | 'opportunity'
        | 'estimate'
        | 'salesOrder'
        | 'invoice'
        | 'cashSale'
        | 'returnAuthorization'
        | 'purchaseOrder'
        | 'vendorBill'
        | 'vendorReturnAuthorization'
      id: string
      target_record_type: NetSuiteTransactionType
      external_reference: string
      provider_data?: Record<string, unknown>
      replace_sublists?: string[]
    }
type HoldedPage = {cursor?: string; limit?: number}
export type HoldedRead =
  | {action: 'get-contact' | 'get-invoice'; id: string}
  | (HoldedPage & {action: 'search-contacts'; name: string})
  | (HoldedPage & {action: 'search-invoices-by-number'; document_number: string})
  | (HoldedPage & {
      action: 'list-contacts'
      phone?: string
      mobile?: string
      email?: string
      custom_id?: string
      code?: string
      type?: 'client' | 'debtor' | 'supplier' | 'creditor' | 'lead'
      sort?: 'created_at' | '-created_at'
    })
  | (HoldedPage & {
      action: 'list-invoices'
      contact_id?: string
      status?:
        | 'pending'
        | 'completed'
        | 'partial'
        | 'cancelled'
        | 'failed'
        | 'overdue'
        | 'outstanding'
      start_date?: string
      end_date?: string
      due_date_start?: string
      due_date_end?: string
      sort?: 'date' | '-date' | 'dueDate' | '-dueDate' | 'total' | '-total'
      approval_status?: 'draft' | 'approved'
      accounting_account_num?: number
    })
export type HoldedWrite =
  | {action: 'create-contact'; body: Record<string, unknown> & {name: string}}
  | {
      action: 'create-invoice'
      body: Record<string, unknown> & {contact_id: string; items: Record<string, unknown>[]}
    }
  | {action: 'update-contact'; id: string; body: Record<string, unknown>}
  | {action: 'update-invoice'; id: string; expected_total: string; body: Record<string, unknown>}
  | {action: 'delete-contact' | 'delete-invoice'; id: string; confirm_delete: true}
export type ZohoBooksWebhookResource =
  | 'bill_payments'
  | 'bills'
  | 'contacts'
  | 'credit_notes'
  | 'expenses'
  | 'invoices'
  | 'items'
  | 'journal_entries'
  | 'payments'
  | 'purchase_orders'
  | 'quotes'
  | 'recurring_invoices'
  | 'sales_orders'

export interface ZohoBooksWebhookStatus {
  configured: boolean
  created_at: string | null
  last_received_at: string | null
  urls: Record<ZohoBooksWebhookResource, string>
}

export interface ZohoBooksWebhookSecret extends ZohoBooksWebhookStatus {
  secret: string
}

export interface RilletWebhookStatus {
  configured: boolean
  url: string
  entities: string[]
  created_at: string | null
  last_received_at: string | null
}

export type ZohoBooksReadAction =
  | 'get-bank-account'
  | 'get-bill'
  | 'get-chart-of-account'
  | 'get-contact'
  | 'get-credit-note'
  | 'get-credit-note-refund'
  | 'get-estimate'
  | 'get-expense'
  | 'get-invoice'
  | 'get-item'
  | 'get-journal'
  | 'get-payment'
  | 'get-purchase-order'
  | 'get-recurring-invoice'
  | 'get-sales-order'
  | 'get-vendor-payment'
  | 'list-bank-accounts'
  | 'list-bills'
  | 'list-chart-of-accounts'
  | 'list-contacts'
  | 'list-credit-note-invoices'
  | 'list-credit-note-refunds'
  | 'list-credit-notes'
  | 'list-currencies'
  | 'list-estimates'
  | 'list-expenses'
  | 'list-invoices'
  | 'list-items'
  | 'list-journals'
  | 'list-organizations'
  | 'list-payments'
  | 'list-purchase-orders'
  | 'list-recurring-invoices'
  | 'list-sales-orders'
  | 'list-taxes'
  | 'list-vendor-payments'
export type ZohoBooksWriteAction =
  | 'apply-credit-note'
  | 'approve-bill'
  | 'approve-credit-note'
  | 'approve-estimate'
  | 'approve-invoice'
  | 'approve-purchase-order'
  | 'approve-sales-order'
  | 'cancel-invoice-write-off'
  | 'cancel-purchase-order'
  | 'create-bank-account'
  | 'create-bill'
  | 'create-chart-of-account'
  | 'create-contact'
  | 'create-credit-note'
  | 'create-credit-note-refund'
  | 'create-estimate'
  | 'create-expense'
  | 'create-invoice'
  | 'create-invoice-from-sales-order'
  | 'create-item'
  | 'create-journal'
  | 'create-payment'
  | 'create-purchase-order'
  | 'create-recurring-invoice'
  | 'create-sales-order'
  | 'create-vendor-payment'
  | 'delete-bank-account'
  | 'delete-bill'
  | 'delete-chart-of-account'
  | 'delete-contact'
  | 'delete-credit-note'
  | 'delete-credit-note-refund'
  | 'delete-estimate'
  | 'delete-expense'
  | 'delete-invoice'
  | 'delete-item'
  | 'delete-journal'
  | 'delete-payment'
  | 'delete-purchase-order'
  | 'delete-recurring-invoice'
  | 'delete-sales-order'
  | 'delete-vendor-payment'
  | 'mark-bill-open'
  | 'mark-credit-note-draft'
  | 'mark-credit-note-open'
  | 'mark-estimate-accepted'
  | 'mark-estimate-declined'
  | 'mark-estimate-sent'
  | 'mark-invoice-draft'
  | 'mark-invoice-sent'
  | 'mark-purchase-order-billed'
  | 'mark-purchase-order-open'
  | 'mark-sales-order-open'
  | 'resume-recurring-invoice'
  | 'send-credit-note-email'
  | 'send-estimate-email'
  | 'send-invoice-email'
  | 'send-purchase-order-email'
  | 'send-sales-order-email'
  | 'stop-recurring-invoice'
  | 'submit-bill'
  | 'submit-credit-note'
  | 'submit-estimate'
  | 'submit-invoice'
  | 'submit-purchase-order'
  | 'submit-sales-order'
  | 'unapply-credit-note'
  | 'update-bank-account'
  | 'update-bill'
  | 'update-chart-of-account'
  | 'update-contact'
  | 'update-credit-note'
  | 'update-credit-note-refund'
  | 'update-estimate'
  | 'update-expense'
  | 'update-invoice'
  | 'update-invoice-custom-fields'
  | 'update-item'
  | 'update-journal'
  | 'update-payment'
  | 'update-purchase-order'
  | 'update-recurring-invoice'
  | 'update-sales-order'
  | 'update-vendor-payment'
  | 'void-bill'
  | 'void-credit-note'
  | 'void-invoice'
  | 'void-sales-order'
  | 'write-off-invoice'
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

export type AttachmentParentResourceType =
  | 'invoices'
  | 'quotes'
  | 'purchase_orders'
  | 'bills'
  | 'credit_notes'

export type CustomerWebhookEventType =
  | 'connection.created'
  | 'connection.updated'
  | 'connection.disconnected'
  | 'sync.completed'
  | 'invoice.updated'
  | 'acumatica.push'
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

export type CursorPaginationMeta = {limit: number} & (
  | {has_more: true; next_cursor: string}
  | {has_more: false; next_cursor: null}
)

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
  updated_since?: string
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
    category_type: 'tracking' | 'class' | 'department' | 'location' | 'project' | 'job'
    is_header?: boolean | null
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
  | 'sales_receipts'
  | 'refund_receipts'
  | 'deposits'
  | 'transfers'
  | 'sales_orders'
  | 'recurring_invoices'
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
  write_formats?: ('normalized' | 'provider_data')[]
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
  periods?: number
  timeframe?: ComparativeTimeframe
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
  oauth_scopes?: string[] | null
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
