export type CampfirePosting = 'proposal' | 'direct'
export type CampfireTerms =
  | 'custom'
  | 'due_on_receipt'
  | `net_${5 | 7 | 10 | 15 | 20 | 30 | 40 | 45 | 60 | 90 | 105 | 120}`

export interface CampfireInvoice {
  entity_id: string
  client_id: string
  invoice_date: string
  due_date: string
  currency: string
  ref_number: string
  invoice_number?: string
  purchase_order_number?: string
  message_on_invoice?: string
  terms?: CampfireTerms
  payment_status?: 'draft' | 'open'
  lines: {
    product_id: string
    description?: string
    quantity: number
    rate: number
    amount: number
    tax?: number
    service_date?: string
    department_id?: string
  }[]
}

export interface CampfireBill {
  entity_id: string
  vendor_id: string
  bill_number: string
  bill_date: string
  due_date: string
  currency: string
  message_on_bill?: string
  terms?: CampfireTerms
  lines: {
    account_id: string
    description?: string
    amount: number
    tax?: number
    department_id?: string
    customer_id?: string
  }[]
}

export interface CampfireJournalLineDetails {
  account_id: string
  description?: string
  vendor_id?: string
  department_id?: string
  tag_ids?: string[]
}
export type CampfireJournalLine = CampfireJournalLineDetails &
  ({debit: number; credit?: never} | {credit: number; debit?: never})

export interface CampfireJournalEntry {
  entity_id: string
  date: string
  currency: string
  ref_number: string
  memo?: string
  lines: CampfireJournalLine[]
}

export type CampfireWrite = {posting: CampfirePosting} & (
  | {action: 'create_invoice'; invoice: CampfireInvoice}
  | {action: 'create_bill'; bill: CampfireBill}
  | {action: 'create_journal_entry'; journal_entry: CampfireJournalEntry}
)

export interface CampfireProposal {
  operation_id: string
  outcome: 'posted' | 'pending_approval'
  resource_type: 'invoices' | 'bills' | 'journal_entries'
  reference: string
  draft_id: string | null
  remote_id: string | null
  record: Record<string, unknown> | null
  checked_at: string
}
