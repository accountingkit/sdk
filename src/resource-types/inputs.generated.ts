// Generated from accounting write schemas and provider capabilities.
import type {AtLeastOne, ExactlyOne} from './constraints.js'

type ProviderOptions = {
  exact_online?: {journal: string}
  rillet?: {
    scope?: 'REVENUE_RECOGNITION_ONLY' | 'FULL'
    invoice_number?: string
    email_recipients?: Array<string>
  }
  lexware_office?: {
    tax_type?:
      | 'net'
      | 'gross'
      | 'vatfree'
      | 'constructionService13b'
      | 'thirdPartyCountryService'
      | 'thirdPartyCountryDelivery'
    language?: 'de' | 'en'
    title?: string
    introduction?: string
    remark?: string
    unit_name?: string
    shipping_type?: 'service' | 'serviceperiod' | 'delivery' | 'deliveryperiod' | 'none'
    shipping_date?: string
    shipping_end_date?: string
    preceding_voucher_id?: string
  }
  zoho_books?: {
    currency_id?: string
    gst_treatment?: 'business_gst' | 'business_none' | 'overseas' | 'consumer'
    reason_for_credit_debit_note?:
      | 'tax_treatment_error'
      | 'supply_cancellation'
      | 'change_of_tax_treatment'
      | 'consideration_adjustment'
      | 'return_of_goods_or_services'
      | 'volume_discount'
      | 'others'
    place_of_supply?: string
    payment_mode?: 'check' | 'cash' | 'creditcard' | 'banktransfer' | 'bankremittance' | 'others'
    custom_fields?: [
      {customfield_id: string; value: string | number | boolean},
      ...Array<{customfield_id: string; value: string | number | boolean}>,
    ]
  }
  myob?: {
    account_id?: string
    tax_code_id?: string
    freight_tax_code_id?: string
    job_id?: string
    tax_inclusive?: boolean
  }
  sage_accounting?: {ledger_account_id?: string; tax_rate_id?: string}
  xero?: {
    account_code?: string
    bank_account_id?: string
    bank_account_code?: string
    tax_type?: string
    branding_theme_id?: string
    line_amount_types?: 'Exclusive' | 'Inclusive' | 'NoTax'
  }
  quickbooks_online?: {
    contact_type?: 'customer' | 'vendor'
    item_id?: string
    expense_account_id?: string
    ap_account_id?: string
    doc_number?: string
    customer_memo?: string
    custom_fields?: [
      ExactlyOne<{definition_id?: string; name?: string; value: string}, 'definition_id' | 'name'>,
      ...Array<
        ExactlyOne<{definition_id?: string; name?: string; value: string}, 'definition_id' | 'name'>
      >,
    ]
    payment_method_id?: string
    payment_reference_number?: string
    pay_type?: 'Check' | 'CreditCard'
    payment_type?: 'Cash' | 'Check' | 'CreditCard'
    department_id?: string
    class_id?: string
    sales_term_id?: string
    discount?: ExactlyOne<
      {percent?: number; amount?: number; account_id?: string; apply_tax_after_discount?: boolean},
      'amount' | 'percent'
    >
    shipping?: {
      amount?: number
      tax_type?: string
      method?: string
      date?: string
      tracking_number?: string
      address?: {
        line1?: string
        line2?: string
        city?: string
        region?: string
        postal_code?: string
        country?: string
      }
    } & ({tax_type?: never} | {amount: number})
  }
  sage_intacct?: {
    custom_fields?: Record<
      string,
      string | number | boolean | Array<string> | {key: string} | {id: string} | null
    >
    dimensions?: Record<string, {key: string} | {id: string}>
    gl_account_id?: string
    location_id?: string
    department_id?: string
    project_id?: string
    class_id?: string
    contact_type?: 'customer' | 'vendor'
    item_id?: string
    warehouse_id?: string
    unit?: string
    payment_method?:
      | 'printedCheck'
      | 'creditCard'
      | 'eft'
      | 'cash'
      | 'onlineChargeCard'
      | 'onlineAchDebit'
      | 'paymentAcceptanceService'
      | 'ach'
    use_undeposited_funds?: boolean
    adjustment_summary_id?: string
    advance_summary_id?: string
    bill_summary_id?: string
    bank_account_id?: string
    employee_id?: string
    expense_type_id?: string
    base_currency?: string
  }
  freshbooks?: {
    language?: string
    payment_type?:
      | 'Check'
      | 'Credit'
      | 'Cash'
      | 'Bank Transfer'
      | 'Credit Card'
      | 'Debit'
      | 'PayPal'
      | '2Checkout'
      | 'ACH'
      | 'Other'
    estimate_id?: string
    credit_number?: string
    terms?: string
    sub_type?: string
    parent_account?: string
    vendor_id?: string
    client_id?: string
    category_id?: string
    staff_id?: string
    due_offset_days?: number
    discount?: {percent: number; description?: string}
    deposit?: ExactlyOne<{amount?: number; percent?: number}, 'amount' | 'percent'>
    template?: string
    presentation?: AtLeastOne<{
      layout?: 'simple' | 'modern' | 'classic'
      font?: 'modern' | 'classic'
      primary_color?: string
      date_format?: string
    }>
  }
  wave?: {
    product_id?: string
    payment_method?:
      | 'BANK_TRANSFER'
      | 'BANK'
      | 'CASH'
      | 'CHEQUE'
      | 'CREDIT_CARD'
      | 'PAYPAL'
      | 'OTHER'
      | 'UNSPECIFIED'
    title?: string
    subhead?: string
    memo?: string
    footer?: string
    anchor_account_id?: string
    expense_account_id?: string
    notes?: string
    customer_id?: string
    sales_tax_ids?: Array<string>
    discount?: ExactlyOne<
      {percent?: number; amount?: number; name?: string},
      'amount' | 'percent'
    > | null
    deposit?: ExactlyOne<
      {percent?: number; amount?: number; required?: boolean},
      'amount' | 'percent'
    > | null
    credit_card_payments_enabled?: boolean
    bank_payments_enabled?: boolean
    amex_payments_enabled?: boolean
    direction?: 'WITHDRAWAL' | 'DEPOSIT'
  }
  netsuite?: {
    contact_type?: 'customer' | 'vendor'
    subsidiary_id?: string
    item_id?: string
    expense_account_id?: string
    account_id?: string
    ap_account_id?: string
    employee_id?: string
    expense_category_id?: string
    payment_method_id?: string
    sales_order_id?: string
    undep_funds?: boolean
    location_id?: string
    department_id?: string
    class_id?: string
    custom_fields?: Record<
      string,
      string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
    >
  }
}

type ContactProviderOptions = Omit<ProviderOptions, 'lexware_office'> & {
  lexware_office?: {allow_tax_free_invoices?: boolean}
}

type ContactInput = {
  external_reference: string
  name: string
  first_name?: string
  last_name?: string
  email?: string
  phone?: string
  website?: string
  tax_number?: string
  currency?: string
  status?: 'active' | 'archived'
  roles?: Array<'customer' | 'supplier'>
  addresses?: Array<{
    type: 'street' | 'po_box'
    line1?: string
    line2?: string
    city?: string
    region?: string
    postal_code?: string
    country?: string
  }>
  provider_options?: ContactProviderOptions
}

type ItemInput = {
  external_reference?: string
  code: string
  name: string
  description?: string
  purchase_description?: string
  sales_unit_price?: number
  purchase_unit_price?: number
  sales_account_code?: string
  purchase_account_code?: string
  sales_tax_type?: string
  purchase_tax_type?: string
  is_sold?: boolean
  is_purchased?: boolean
  is_tracked?: boolean
  quantity_on_hand?: number
  inventory_asset_account_code?: string
  status?: 'active' | 'archived'
  provider_options?: {
    quickbooks_online?: {
      type?: 'Service' | 'NonInventory' | 'Inventory'
      income_account_id?: string
      expense_account_id?: string
      asset_account_id?: string
      qty_on_hand?: number
      inv_start_date?: string
    }
    sage_intacct?: {
      custom_fields?: Record<
        string,
        string | number | boolean | Array<string> | {key: string} | {id: string} | null
      >
      item_type?:
        | 'inventory'
        | 'nonInventory'
        | 'purchaseOnlyNonInventory'
        | 'salesOnlyNonInventory'
        | 'kit'
        | 'stockableKit'
      cost_method?: 'standard' | 'average' | 'FIFO' | 'LIFO'
      gl_group_id?: string
      product_line_id?: string
      unit_of_measure_group_id?: string
    }
    freshbooks?: {
      currency?: string
      inventory?: number
      quantity?: number
      tax1_id?: string
      tax2_id?: string
    }
    wave?: {
      income_account_id?: string
      expense_account_id?: string
      default_sales_tax_ids?: Array<string>
    }
    netsuite?: {
      subsidiary_id?: string
      item_type?:
        | 'nonInventorySaleItem'
        | 'nonInventoryPurchaseItem'
        | 'nonInventoryResaleItem'
        | 'serviceSaleItem'
        | 'servicePurchaseItem'
        | 'serviceResaleItem'
        | 'inventoryItem'
        | 'otherChargeSaleItem'
        | 'otherChargePurchaseItem'
        | 'otherChargeResaleItem'
      income_account_id?: string
      expense_account_id?: string
      cogs_account_id?: string
      asset_account_id?: string
      tax_schedule_id?: string
      price_level_id?: string
      currency?: string
      include_children?: boolean
      location_id?: string
      department_id?: string
      class_id?: string
    }
    lexware_office?: {
      type?: 'PRODUCT' | 'SERVICE'
      unit_name?: string
      price_type?: 'NET' | 'GROSS'
    }
  }
}

type AccountInput = {
  external_reference?: string
  code?: string
  name: string
  classification?: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense'
  type?: string
  subtype?: string
  status?: 'active' | 'archived'
  currency?: string
  tax_type?: string
  description?: string
  provider_options?: {
    xero?: {
      enable_payments_to_account?: boolean
      show_in_expense_claims?: boolean
      add_to_watchlist?: boolean
      bank_account_number?: string
      bank_account_type?: 'BANK' | 'CREDITCARD' | 'PAYPAL' | 'NONE'
    }
    quickbooks_online?: {
      account_type?: string
      account_sub_type?: string
      parent_account_id?: string
    }
    sage_intacct?: {
      custom_fields?: Record<
        string,
        string | number | boolean | Array<string> | {key: string} | {id: string} | null
      >
      account_type?: 'balanceSheet' | 'incomeStatement'
      normal_balance?: 'debit' | 'credit'
      closing_type?: 'nonClosingAccount' | 'closingAccount' | 'closedToAccount'
      close_to_gl_account_id?: string
      category?: string
      disallow_direct_posting?: boolean
    }
    freshbooks?: {sub_type?: string; parent_account?: string}
    wave?: {subtype?: string}
    netsuite?: {
      subsidiary_id?: string
      account_type?:
        | 'Bank'
        | 'AcctRec'
        | 'OthCurrAsset'
        | 'UnbilledRec'
        | 'DeferExpense'
        | 'FixedAsset'
        | 'OthAsset'
        | 'AcctPay'
        | 'CredCard'
        | 'OthCurrLiab'
        | 'DeferRevenue'
        | 'LongTermLiab'
        | 'Equity'
        | 'Income'
        | 'OthIncome'
        | 'COGS'
        | 'Expense'
        | 'OthExpense'
      parent_account_id?: string
      include_children?: boolean
    }
  }
}

type TaxRateInput = {
  external_reference?: string
  code?: string
  name: string
  rate?: number
  compound?: boolean
  components?: [
    {
      name: string
      rate: number
      is_compound?: boolean
      is_non_recoverable?: boolean
      tax_agency_id?: string
      applicable_on?: 'Sales' | 'Purchase'
    },
    ...Array<{
      name: string
      rate: number
      is_compound?: boolean
      is_non_recoverable?: boolean
      tax_agency_id?: string
      applicable_on?: 'Sales' | 'Purchase'
    }>,
  ]
  status?: 'active' | 'archived'
  description?: string
  tax_type?: 'sale' | 'purchase'
  tax_number?: string
  show_tax_number_on_invoices?: boolean
  is_compound?: boolean
  is_recoverable?: boolean
  effective_date?: string
  provider_options?: {
    xero?: {report_tax_type?: string}
    quickbooks_online?: {tax_agency_id?: string; tax_applicable_on?: 'Sales' | 'Purchase'}
    sage_intacct?: {
      custom_fields?: Record<
        string,
        string | number | boolean | Array<string> | {key: string} | {id: string} | null
      >
      tax_solution_id?: string
      tax_authority_id?: string
      gl_account_id?: string
      tax_rate_category?:
        | 'standard'
        | 'reduced'
        | 'exempt'
        | 'zero'
        | 'federal'
        | 'provincial'
        | 'reverseChargeVAT'
        | 'intraCommunityDeliveryExemption'
        | 'exportOutsideEUExemption'
        | 'outsideVATScope'
      amount_to_tax?: 'fullAmount' | 'amountWithinRange'
      tax_unique_id?: string
      reverse_charge?: boolean
    }
    netsuite?: {
      record_type?: 'tax_code' | 'tax_type'
      tax_type_id?: string
      country?: string
      does_not_add_to_total?: boolean
      nexus_accounts?: Array<{
        nexus_id: string
        payables_account_id?: string
        receivables_account_id?: string
      }>
    }
  }
}

type LineItemInput = {
  provider_options?: {
    sage_accounting?: {ledger_account_id?: string; tax_rate_id?: string}
    netsuite?: {
      custom_fields?: Record<
        string,
        string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
      >
    }
    sage_intacct?: {
      custom_fields?: Record<
        string,
        string | number | boolean | Array<string> | {key: string} | {id: string} | null
      >
      dimensions?: Record<string, {key: string} | {id: string}>
    }
    rillet?: {
      tax_amount?: string
      revenue?: {
        start_date?: string
        end_date?: string
        pattern?: 'DAILY' | 'EVEN_PERIOD'
        account_code?: string
      } & ({start_date?: never; end_date?: never} | {start_date: string; end_date: string})
    }
  }
  external_reference?: string
  item_id?: string
  item_code?: string
  description: string
  quantity?: number
  unit_amount?: number
  discount_rate?: number
  account_code?: string
  tax_type?: string
}

type AccountingDocumentInput = {
  external_reference: string
  contact_id: string
  currency?: string
  status?: string
  issue_date?: string
  due_date?: string
  expiry_date?: string
  line_items: [LineItemInput, ...Array<LineItemInput>]
  provider_options?: ProviderOptions
}

type CreditNoteInput = {
  external_reference: string
  contact_id: string
  credit_type?: 'accounts_receivable' | 'accounts_payable'
  number?: string
  currency?: string
  status?: string
  issue_date?: string
  description?: string
  terms?: string
  line_items: [LineItemInput, ...Array<LineItemInput>]
  provider_options?: ProviderOptions
}

type PrepaymentInput = {
  external_reference: string
  contact_id: string
  account_id?: string
  date?: string
  issue_date?: string
  number?: string
  currency?: string
  status?: string
  description?: string
  terms?: string
  line_items: [LineItemInput, ...Array<LineItemInput>]
  provider_options?: ProviderOptions
}

type OverpaymentInput = {
  external_reference: string
  contact_id: string
  account_id: string
  amount: number
  date: string
  currency?: string
  description?: string
  provider_options?: ProviderOptions
}

type PaymentInput = {
  external_reference: string
  invoice_id: string
  account_id: string
  amount: number
  date: string
  currency_rate?: number
  provider_options?: ProviderOptions
}

type BillLineItemInput = AtLeastOne<
  {
    external_reference?: string
    item_id?: string
    item_code?: string
    account_id?: string
    account_code?: string
    description: string
    quantity?: string | number
    unit_amount?: string | number
    amount?: string | number
    discount_rate?: string | number
    tax_type?: string
    tax_rate_id?: string
    tax_amount?: string | number
    location_id?: string
    department_id?: string
    class_id?: string
    project_id?: string
    tracking?: Array<{name?: string; option?: string; category_id?: string; option_id?: string}>
    provider_options?: {
      netsuite?: {
        custom_fields?: Record<
          string,
          string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
        >
      }
      sage_intacct?: {
        custom_fields?: Record<
          string,
          string | number | boolean | Array<string> | {key: string} | {id: string} | null
        >
        dimensions?: Record<string, {key: string} | {id: string}>
      }
    }
  },
  'amount' | 'unit_amount'
>

type BillInput = {
  external_reference: string
  contact_id: string
  number?: string
  reference?: string
  description?: string
  currency?: string
  currency_rate?: string | number
  status?: 'draft' | 'submitted' | 'authorised'
  issue_date?: string
  due_date?: string
  line_amount_type?: 'exclusive' | 'inclusive' | 'no_tax'
  location_id?: string
  department_id?: string
  class_id?: string
  project_id?: string
  line_items: [BillLineItemInput, ...Array<BillLineItemInput>]
  provider_options?: ProviderOptions
}

type BillPaymentInput = AtLeastOne<
  {
    external_reference: string
    bill_id?: string
    allocations?: [
      {bill_id: string; amount: string | number},
      ...Array<{bill_id: string; amount: string | number}>,
    ]
    contact_id?: string
    account_id?: string
    amount: string | number
    date: string
    currency?: string
    currency_rate?: string | number
    payment_method?: string
    reference?: string
    description?: string
    provider_options?: ProviderOptions
  },
  'bill_id' | 'allocations'
>

type ExpenseLineItemInput = AtLeastOne<
  {
    external_reference?: string
    item_id?: string
    item_code?: string
    account_id?: string
    account_code?: string
    category_id?: string
    description: string
    quantity?: string | number
    unit_amount?: string | number
    amount?: string | number
    tax_type?: string
    tax_rate_id?: string
    tax_amount?: string | number
    location_id?: string
    department_id?: string
    class_id?: string
    project_id?: string
    tracking?: Array<{name?: string; option?: string; category_id?: string; option_id?: string}>
    provider_options?: {
      netsuite?: {
        custom_fields?: Record<
          string,
          string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
        >
      }
      sage_intacct?: {
        custom_fields?: Record<
          string,
          string | number | boolean | Array<string> | {key: string} | {id: string} | null
        >
        dimensions?: Record<string, {key: string} | {id: string}>
      }
      wave?: {
        expense_account_id?: string
        customer_id?: string
        sales_taxes?: [
          {sales_tax_id: string; amount: string | number},
          ...Array<{sales_tax_id: string; amount: string | number}>,
        ]
      }
    }
  },
  'amount' | 'unit_amount'
>

type ExpenseInput = AtLeastOne<
  {
    external_reference: string
    contact_id?: string
    vendor_name?: string
    account_id?: string
    account_code?: string
    expense_account_id?: string
    expense_account_code?: string
    category_id?: string
    date: string
    currency?: string
    currency_rate?: string | number
    payment_type?: 'cash' | 'check' | 'credit_card' | 'bank_transfer' | 'other'
    status?: 'draft' | 'submitted' | 'authorised' | 'paid'
    description?: string
    reference?: string
    amount?: string | number
    tax_amount?: string | number
    tax_type?: string
    tax_rate_id?: string
    line_amount_type?: 'exclusive' | 'inclusive' | 'no_tax'
    location_id?: string
    department_id?: string
    class_id?: string
    project_id?: string
    line_items?: [ExpenseLineItemInput, ...Array<ExpenseLineItemInput>]
    provider_options?: ProviderOptions
  },
  'amount' | 'line_items'
>

type JournalLineInput = ExactlyOne<
  {
    account_id?: string
    account_code?: string
    contact_id?: string
    description?: string
    net_amount: string | number
    class_id?: string
    department_id?: string
    tracking?: Array<{name?: string; option?: string; category_id?: string; option_id?: string}>
    provider_options?: {
      netsuite?: {
        custom_fields?: Record<
          string,
          string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
        >
        location_id?: string
      }
      sage_intacct?: {
        custom_fields?: Record<
          string,
          string | number | boolean | Array<string> | {key: string} | {id: string} | null
        >
        dimensions?: Record<string, {key: string} | {id: string}>
      }
    }
  },
  'account_id' | 'account_code'
>

type JournalEntryInput = {
  external_reference: string
  date: string
  description?: string
  currency?: string
  currency_rate?: string | number
  status?: 'draft' | 'posted'
  lines: [JournalLineInput, JournalLineInput, ...Array<JournalLineInput>]
  provider_options?: {
    netsuite?: {
      location_id?: string
      department_id?: string
      class_id?: string
      custom_fields?: Record<
        string,
        string | number | boolean | null | {id: string} | {items: Array<{id: string}>}
      >
    }
    sage_intacct?: {
      custom_fields?: Record<
        string,
        string | number | boolean | Array<string> | {key: string} | {id: string} | null
      >
      dimensions?: Record<string, {key: string} | {id: string}>
      journal_id: string
      base_location_id?: string
      reversal_date?: string
    }
    rillet?: {reversal_date?: string}
  }
}

type OrganizationUpdateInput = AtLeastOne<{
  name?: string
  display_name?: string
  legal_name?: string
  tax_number?: string
  status?: 'active' | 'archived'
  email?: string
  phone?: string
  website?: string
  financial_year_end_month?: number
  address?: {
    line1?: string
    line2?: string
    city?: string
    region?: string
    postal_code?: string
    country?: string
  }
  legal_address?: {
    line1?: string
    line2?: string
    city?: string
    region?: string
    postal_code?: string
    country?: string
  }
  provider_options?: {
    quickbooks_online?: {
      fiscal_year_start_month?:
        | 'January'
        | 'February'
        | 'March'
        | 'April'
        | 'May'
        | 'June'
        | 'July'
        | 'August'
        | 'September'
        | 'October'
        | 'November'
        | 'December'
    }
  }
}>

type AccountUpdateInput = AtLeastOne<Partial<AccountInput>>

type PaymentUpdateInput = AtLeastOne<Partial<PaymentInput>>

type BillUpdateInput = AtLeastOne<Partial<BillInput>>

type BillPaymentUpdateInput = AtLeastOne<Partial<BillPaymentInput>>

type ExpenseUpdateInput = AtLeastOne<Partial<ExpenseInput>>

type AccountingDocumentUpdateInput = AtLeastOne<Partial<AccountingDocumentInput>>

export type NormalizedCreate = {
  contacts: ContactInput
  items: ItemInput
  accounts: AccountInput
  tax_rates: TaxRateInput
  invoices: AccountingDocumentInput
  quotes: AccountingDocumentInput
  purchase_orders: AccountingDocumentInput
  credit_notes: CreditNoteInput
  prepayments: PrepaymentInput
  overpayments: OverpaymentInput
  payments: PaymentInput
  bills: BillInput
  bill_payments: BillPaymentInput
  expenses: ExpenseInput
  journal_entries: JournalEntryInput
}
export type NormalizedUpdate = {
  organizations: OrganizationUpdateInput
  contacts: ContactInput
  items: ItemInput
  accounts: AccountUpdateInput
  tax_rates: TaxRateInput
  invoices: AccountingDocumentUpdateInput
  quotes: AccountingDocumentUpdateInput
  purchase_orders: AccountingDocumentInput
  credit_notes: CreditNoteInput
  overpayments: CreditNoteInput
  prepayments: PrepaymentInput
  payments: PaymentUpdateInput
  bills: BillUpdateInput
  bill_payments: BillPaymentUpdateInput
  expenses: ExpenseUpdateInput
}

export type SearchKeys = {
  organizations: 'name' | 'provider_id' | 'status'
  contacts: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  items: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  invoices: 'external_reference' | 'number' | 'provider_id' | 'status'
  credit_notes: 'credit_type' | 'external_reference' | 'number' | 'provider_id' | 'status'
  overpayments: 'external_reference' | 'number' | 'provider_id' | 'status'
  prepayments: 'external_reference' | 'number' | 'provider_id' | 'status'
  quotes: 'external_reference' | 'number' | 'provider_id' | 'status'
  payments: 'external_reference' | 'number' | 'provider_id' | 'status'
  purchase_orders: 'external_reference' | 'number' | 'provider_id' | 'status'
  bills: 'external_reference' | 'number' | 'provider_id' | 'status'
  bill_payments: 'external_reference' | 'number' | 'provider_id' | 'status'
  expenses: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  accounts: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  tax_rates: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  tracking_categories: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  branding_themes: 'provider_id' | 'status'
  bank_accounts: 'external_reference' | 'name' | 'number' | 'provider_id' | 'status'
  journal_entries: 'external_reference' | 'number' | 'provider_id' | 'status'
  sales_receipts: 'provider_id'
  refund_receipts: 'provider_id'
  deposits: 'provider_id'
  transfers: 'provider_id'
  sales_orders: 'external_reference' | 'number' | 'provider_id' | 'status'
  recurring_invoices: 'name' | 'provider_id'
}
export type NativeCreate =
  | 'accounts'
  | 'bill_payments'
  | 'bills'
  | 'contacts'
  | 'credit_notes'
  | 'deposits'
  | 'expenses'
  | 'invoices'
  | 'items'
  | 'journal_entries'
  | 'payments'
  | 'prepayments'
  | 'purchase_orders'
  | 'quotes'
  | 'refund_receipts'
  | 'sales_receipts'
  | 'tax_rates'
  | 'transfers'
export type NativeUpdate =
  | 'accounts'
  | 'bill_payments'
  | 'bills'
  | 'contacts'
  | 'credit_notes'
  | 'deposits'
  | 'expenses'
  | 'invoices'
  | 'items'
  | 'overpayments'
  | 'payments'
  | 'prepayments'
  | 'purchase_orders'
  | 'quotes'
  | 'refund_receipts'
  | 'sales_receipts'
  | 'tax_rates'
  | 'transfers'
export type Deletable =
  | 'accounts'
  | 'bill_payments'
  | 'bills'
  | 'contacts'
  | 'credit_notes'
  | 'expenses'
  | 'invoices'
  | 'items'
  | 'journal_entries'
  | 'payments'
  | 'prepayments'
  | 'purchase_orders'
  | 'quotes'
  | 'tax_rates'
