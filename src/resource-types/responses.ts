import type {
  AccountingCreditType,
  AccountingResourceResponse,
  AccountingResourceType,
  TrackingCategoryResponse,
} from '../types.js'

type Amount = string | number | null
type Reference = Record<string, unknown> & {remote_id?: string | null; display_name?: string | null}

// Providers can omit fields on a list or return a partial record after a write.
type DocumentData = {
  contact?: Reference | null
  currency?: string | null
  issue_date?: string | null
  due_date?: string | null
  subtotal?: Amount
  tax_total?: Amount
  total?: Amount
  amount_due?: Amount
  amount_paid?: Amount
  line_items?: Array<
    Record<string, unknown> & {
      description?: string | null
      quantity?: Amount
      unit_amount?: Amount
    }
  > | null
}

type PaymentData = {
  date?: string | null
  amount?: Amount
  currency?: string | null
  reference?: string | null
  account?: Reference | null
}

// Business Central exposes dimensions and Pennylane returns groups without a category_type.
type TrackingData =
  | TrackingCategoryResponse['data']
  | {
      category_type: 'dimension'
      dimension_id: string
      name: string | null
      options: []
      status: 'active' | 'archived'
    }
  | {
      category_type?: never
      dimension_id?: never
      name: string | null
      code: string | null
      group_id: string | null
      options?: never
      status: string | null
    }

type Data = {
  invoices: DocumentData
  quotes: DocumentData & {expiry_date?: string | null}
  purchase_orders: DocumentData
  bills: DocumentData
  credit_notes: DocumentData & {credit_type?: AccountingCreditType | null}
  contacts: {
    display_name?: string | null
    legal_name?: string | null
    first_name?: string | null
    last_name?: string | null
    email?: string | null
    currency?: string | null
    roles?: string[] | null
  }
  payments: PaymentData & {invoice?: Reference | null}
  bill_payments: PaymentData
  expenses: PaymentData
  accounts: {name?: string | null; code?: string | null; currency?: string | null}
  items: {name?: string | null; code?: string | null; description?: string | null}
  tax_rates: {name?: string | null; rate?: Amount}
  tracking_categories: TrackingData
}

export type ResourceRecord<R extends AccountingResourceType> = AccountingResourceResponse & {
  resource_type: R
  data: R extends keyof Data ? Data[R] : Record<string, unknown>
}
