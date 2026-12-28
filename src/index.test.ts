import {createHmac} from 'node:crypto'
import {describe, expect, expectTypeOf, test, vi} from 'bun:test'
import {
  AccountingKitClient,
  AccountingKitError,
  constructWebhookEvent,
  verifyWebhookSignature,
  type CustomerWebhookEventType,
} from './index'

const WEBHOOK_EVENT_TYPES = [
  'connection.created',
  'connection.updated',
  'connection.disconnected',
  'sync.completed',
  'acumatica.push',
  'invoice.updated',
  'invoice.payment_changed',
  'invoice.paid',
  'invoice.due_soon',
  'invoice.overdue',
  'quote.updated',
  'quote.status_changed',
  'automation.succeeded',
  'automation.failed',
] as const

type Fetch = (...args: Parameters<typeof fetch>) => Promise<Response>

function asFetch(fetcher: Fetch): typeof fetch {
  return Object.assign(fetcher, {preconnect: () => {}})
}

describe('AccountingKitClient', () => {
  test('fetches P&L with explicit dates and basis as a read-only request', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValue(new Response(JSON.stringify({success: true, data: {currency: 'USD'}})))
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })
    await client.getProfitAndLoss('connection id', {
      from_date: '2026-10-01',
      to_date: '2026-10-26',
      basis: 'accrual',
    })
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%20id/reports/profit-and-loss?from_date=2026-10-01&to_date=2026-10-26&basis=accrual',
    )
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('GET')
  })

  test('fetches Balance Sheet, Cash Flow, Trial Balance, and AR/AP Aging reports', async () => {
    const fetcher = vi.fn<Fetch>().mockImplementation(
      async () =>
        new Response(JSON.stringify({success: true, data: {currency: 'USD'}}), {
          headers: {'Content-Type': 'application/json'},
        }),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.getBalanceSheet('conn/1', {
      as_of_date: '2026-10-31',
      basis: 'cash',
      periods: 3,
      timeframe: 'month',
    })
    await client.getCashFlow('conn/1', {from_date: '2026-10-01', to_date: '2026-10-31'})
    await client.getTrialBalance('conn/1', {as_of_date: '2026-10-31'})
    await client.getAgedReceivables('conn/1', {as_of_date: '2026-10-31', contact_id: 'cust-1'})
    await client.getAgedPayables('conn/1', {as_of_date: '2026-10-31', contact_id: 'vend-1'})

    expect(fetcher.mock.calls.map(call => call[0])).toEqual([
      'https://api.example.test/v1/connections/conn%2F1/reports/balance-sheet?as_of_date=2026-10-31&basis=cash&periods=3&timeframe=month',
      'https://api.example.test/v1/connections/conn%2F1/reports/cash-flow?from_date=2026-10-01&to_date=2026-10-31',
      'https://api.example.test/v1/connections/conn%2F1/reports/trial-balance?as_of_date=2026-10-31',
      'https://api.example.test/v1/connections/conn%2F1/reports/aged-receivables?as_of_date=2026-10-31&contact_id=cust-1',
      'https://api.example.test/v1/connections/conn%2F1/reports/aged-payables?as_of_date=2026-10-31&contact_id=vend-1',
    ])
    for (const call of fetcher.mock.calls) {
      expect(call[1]?.method).toBe('GET')
      expect(new Headers(call[1]?.headers).has('Idempotency-Key')).toBe(false)
    }
  })
  test('reads connection capabilities without a mutation or idempotency key', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValue(new Response(JSON.stringify({success: true, data: {resources: []}})))
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })
    expect((await client.getCapabilities('connection id')).resources).toEqual([])
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%20id/capabilities',
    )
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('GET')
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).has('Idempotency-Key')).toBe(false)
  })
  test('discovers installed and planned accounting providers', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: [
            {key: 'xero', availability: 'available'},
            {key: 'quickbooks_online', availability: 'coming_soon'},
          ],
        }),
        {headers: {'Content-Type': 'application/json'}},
      ),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const providers = await client.listProviders()

    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.example.test/v1/providers')
    expect(providers.map(provider => provider.availability)).toEqual(['available', 'coming_soon'])
  })

  test('sends bearer authentication and idempotency headers', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: 'queued',
          data: {operation_id: 'operation-1'},
        }),
        {status: 202, headers: {'Content-Type': 'application/json'}},
      ),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test/',
      fetch: asFetch(fetcher),
    })

    await client.runAutomation(
      {
        connection_id: '6cbb3e89-241f-4af8-adb3-bb4de3a17bf2',
        recipe: 'invoice.create',
        input: {external_reference: 'invoice-1'},
      },
      'zenadmin-invoice-1',
    )

    const [url, init] = fetcher.mock.calls[0]!
    const headers = new Headers(init?.headers)
    expect(url).toBe('https://api.example.test/v1/automations')
    expect(headers.get('authorization')).toBe('Bearer aa_test_secret')
    expect(headers.get('idempotency-key')).toBe('zenadmin-invoice-1')
  })

  test('uses the dimension collection for cached lists, live reads and searches', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockImplementation(async () =>
        Response.json({success: true, data: [], meta: {total_records: 0}}),
      )
    const client = new AccountingKitClient({
      apiKey: 'test-key',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })
    const list = await client.listTrackingCategories('books', {status: 'active'})
    expect(list.meta.total_records).toBe(0)
    await client.getTrackingCategory('books', 'Class:42')
    await client.searchTrackingCategories('books', {name: 'Engineering'})
    expect(
      fetcher.mock.calls.map(([url]) => new URL(url instanceof Request ? url.url : url).pathname),
    ).toEqual([
      '/v1/connections/books/tracking_categories',
      '/v1/connections/books/tracking_categories/by-provider-id/Class%3A42',
      '/v1/connections/books/tracking_categories/search',
    ])
    expect(fetcher.mock.calls[2]?.[1]?.body).toBe(JSON.stringify({name: 'Engineering'}))
  })

  test('returns pagination metadata with normalized resources', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: 'ok',
          data: [],
          meta: {current_page: 2, limit: 10, total_records: 12, total_pages: 2},
        }),
        {headers: {'Content-Type': 'application/json'}},
      ),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const result = await client.listResources('connection id', 'invoices', {page: 2, limit: 10})

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%20id/invoices?page=2&limit=10',
    )
    expect(result.meta.total_records).toBe(12)
  })

  test('throws a structured error without exposing credentials', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({success: false, code: 'RATE_LIMITED', message: 'Try again later'}),
          {status: 429, headers: {'X-Request-ID': 'request-1'}},
        ),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const error = await client.listConnections().catch(value => value)

    expect(error).toBeInstanceOf(AccountingKitError)
    expect(error).toMatchObject({
      message: 'Try again later',
      status: 429,
      code: 'RATE_LIMITED',
      requestId: 'request-1',
    })
    expect(String(error)).not.toContain('aa_test_secret')
  })

  test('supports provider-id reads, live search, and provider-rendered PO downloads', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({success: true, data: {provider_id: 'invoice-1'}}), {
          headers: {'Content-Type': 'application/json'},
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({success: true, data: []}), {
          headers: {'Content-Type': 'application/json'},
        }),
      )
      .mockResolvedValueOnce(new Response(new Uint8Array([37, 80, 68, 70])))
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.getResourceByProviderId('connection-1', 'invoices', 'invoice/1')
    await client.searchResources('connection-1', 'quotes', {status: 'ACCEPTED'})
    await client.downloadProviderPdfByProviderId(
      'connection-1',
      'purchase_order.download_pdf',
      'po-1',
    )

    expect(fetcher.mock.calls.map(call => call[0])).toEqual([
      'https://api.example.test/v1/connections/connection-1/invoices/by-provider-id/invoice%2F1',
      'https://api.example.test/v1/connections/connection-1/quotes/search',
      'https://api.example.test/v1/connections/connection-1/provider-actions/purchase_order.download_pdf',
    ])
    const searchBody = fetcher.mock.calls[1]?.[1]?.body
    const downloadBody = fetcher.mock.calls[2]?.[1]?.body
    expect(typeof searchBody).toBe('string')
    expect(typeof downloadBody).toBe('string')
    expect(JSON.parse(searchBody as string)).toEqual({status: 'ACCEPTED'})
    expect(JSON.parse(downloadBody as string)).toEqual({provider_id: 'po-1'})
  })

  test('supports operation replay, delivery replay, and status-aware invoice cancellation', async () => {
    const fetcher = vi.fn<Fetch>().mockImplementation(
      async () =>
        new Response(JSON.stringify({success: true, data: {operation_id: 'operation-1'}}), {
          headers: {'Content-Type': 'application/json'},
        }),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.replayOperation('operation/1', 'Configuration fixed', 'replay-operation-1')
    await client.replayWebhookDelivery('delivery/1', 'Destination restored', 'replay-delivery-1')
    await client.cancelInvoice('connection/1', 'invoice/1', 'cancel-invoice-1', 'Order cancelled')
    await client.cancelInvoiceByProviderId(
      'connection/1',
      'xero/invoice/1',
      'cancel-provider-invoice-1',
      'Order cancelled',
    )

    expect(fetcher.mock.calls.map(call => call[0])).toEqual([
      'https://api.example.test/v1/operations/operation%2F1/replay',
      'https://api.example.test/v1/webhook-deliveries/delivery%2F1/replay',
      'https://api.example.test/v1/connections/connection%2F1/invoices/invoice%2F1/cancel',
      'https://api.example.test/v1/connections/connection%2F1/invoices/by-provider-id/xero%2Finvoice%2F1/cancel',
    ])
    expect(
      fetcher.mock.calls.map(call => new Headers(call[1]?.headers).get('idempotency-key')),
    ).toEqual([
      'replay-operation-1',
      'replay-delivery-1',
      'cancel-invoice-1',
      'cancel-provider-invoice-1',
    ])
  })

  test('queues invoice-first reconciliation with an idempotency key', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(JSON.stringify({success: true, data: {operation_id: 'sync-1'}}), {
        status: 202,
        headers: {'Content-Type': 'application/json'},
      }),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.syncConnection('connection/1', 'reconcile-1')

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%2F1/sync',
    )
    expect(JSON.parse(fetcher.mock.calls[0]?.[1]?.body as string)).toEqual({
      scope: 'invoices',
      emit_invoice_snapshots: false,
    })
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('idempotency-key')).toBe(
      'reconcile-1',
    )
  })

  test('can emit invoice snapshots for a consumer bootstrap', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(JSON.stringify({success: true, data: {operation_id: 'operation-1'}}), {
        status: 202,
        headers: {'Content-Type': 'application/json'},
      }),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.syncConnection('connection-1', 'bootstrap-1', 'invoices', true)

    expect(JSON.parse(fetcher.mock.calls[0]?.[1]?.body as string)).toEqual({
      scope: 'invoices',
      emit_invoice_snapshots: true,
    })
  })

  test('lists terminal webhook deliveries for operational recovery', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(JSON.stringify({success: true, data: []}), {
        headers: {'Content-Type': 'application/json'},
      }),
    )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.listWebhookDeliveries({state: 'dead_letter', limit: 50})

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/webhook-deliveries?state=dead_letter&limit=50',
    )
  })

  test('calls quote.get_online_url, quote.email, invoice.email, and deleteResource', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {url: 'https://go.xero.com/app/!123/quotes/view/q1', kind: 'deep_link'},
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {sent: true, resource_id: 'inv-1', provider_id: 'p-1'},
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {sent: true, resource_id: 'q-1', provider_id: 'est-1'},
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {resource: null, deletion_status: 'deleted'},
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const quoteLink = await client.getOnlineQuoteUrl('conn-1', 'q-1')
    expect(quoteLink).toEqual({
      url: 'https://go.xero.com/app/!123/quotes/view/q1',
      kind: 'deep_link',
    })
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/provider-actions/quote.get_online_url',
    )

    const emailed = await client.emailInvoice('conn-1', 'inv-1', {email: 'buyer@example.com'})
    expect(emailed).toEqual({sent: true, resource_id: 'inv-1', provider_id: 'p-1'})
    expect(JSON.parse(fetcher.mock.calls[1]?.[1]?.body as string)).toEqual({
      resource_id: 'inv-1',
      email: 'buyer@example.com',
    })

    const emailedQuote = await client.emailQuote('conn-1', 'q-1', {email: 'quotes@example.com'})
    expect(emailedQuote).toEqual({sent: true, resource_id: 'q-1', provider_id: 'est-1'})
    expect(fetcher.mock.calls[2]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/provider-actions/quote.email',
    )

    const deleted = await client.deleteResource('conn-1', 'quotes', 'q-1', 'del-q-1')
    expect(deleted).toEqual({resource: null, deletion_status: 'deleted'})
    expect(fetcher.mock.calls[3]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/quotes/q-1',
    )
    expect(fetcher.mock.calls[3]?.[1]?.method).toBe('DELETE')
    expect(new Headers(fetcher.mock.calls[3]?.[1]?.headers).get('idempotency-key')).toBe('del-q-1')
  })

  test('provisions a zero-setup test Sandbox Ledger connection', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            connection_id: 'conn-sbx-1',
            provider: 'sandbox',
            environment: 'test',
            status: 'active',
          },
        }),
        {status: 201, headers: {'Content-Type': 'application/json'}},
      ),
    )
    const client = new AccountingKitClient({
      apiKey: 'acct_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const created = await client.createSandboxConnection({external_account_id: 'demo_1'})
    expect(created.provider).toBe('sandbox')
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.example.test/v1/connections/sandbox')
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('POST')
    expect(JSON.parse(fetcher.mock.calls[0]?.[1]?.body as string)).toEqual({
      external_account_id: 'demo_1',
    })
  })

  test('passes credit_type when listing credit_notes', async () => {
    const fetcher = vi.fn<Fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: 'ok',
          data: [],
          meta: {page: 1, limit: 20, total: 0, total_pages: 0},
        }),
        {headers: {'Content-Type': 'application/json'}},
      ),
    )
    const client = new AccountingKitClient({
      apiKey: 'acct_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.listResources('conn-1', 'credit_notes', {
      status: 'authorised',
      credit_type: 'accounts_payable',
    })

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/credit_notes?status=authorised&credit_type=accounts_payable',
    )
  })

  test('allocates and deletes credit note allocations with idempotency keys', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              allocation_id: 'alloc-1',
              credit_note_resource_id: 'cn-1',
              credit_note_provider_id: 'xero-cn-1',
              invoice_provider_id: 'inv-1',
              invoice_number: 'INV-101',
              amount: '60.5',
              currency: 'USD',
              date: '2026-12-05',
              status: 'active',
            },
          }),
          {status: 201, headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              allocation_id: 'alloc-1',
              credit_note_resource_id: 'cn-1',
              credit_note_provider_id: 'xero-cn-1',
              status: 'deleted',
            },
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
    const client = new AccountingKitClient({
      apiKey: 'acct_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const allocated = await client.allocateCreditNote(
      'conn-1',
      'cn-1',
      {invoice_id: 'inv-1', amount: 60.5, date: '2026-12-05'},
      'idem-alloc-1',
    )
    expect(allocated.allocation_id).toBe('alloc-1')
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/credit_notes/cn-1/allocations',
    )
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('POST')
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).get('idempotency-key')).toBe(
      'idem-alloc-1',
    )
    expect(JSON.parse(fetcher.mock.calls[0]?.[1]?.body as string)).toEqual({
      invoice_id: 'inv-1',
      amount: 60.5,
      date: '2026-12-05',
    })

    const deleted = await client.deleteCreditNoteAllocation(
      'conn-1',
      'cn-1',
      'alloc/1',
      'idem-del-1',
    )
    expect(deleted.status).toBe('deleted')
    expect(fetcher.mock.calls[1]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/credit_notes/cn-1/allocations/alloc%2F1',
    )
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('DELETE')
    expect(new Headers(fetcher.mock.calls[1]?.[1]?.headers).get('idempotency-key')).toBe(
      'idem-del-1',
    )
  })

  test('lists, uploads, and downloads attachments on quotes, purchase_orders, and invoices', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: [{attachment_id: 'att-1', file_name: 'spec.pdf'}],
          }),
          {headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {attachment_id: 'att-1', file_name: 'spec.pdf'},
          }),
          {status: 201, headers: {'Content-Type': 'application/json'}},
        ),
      )
      .mockResolvedValueOnce(
        new Response(new Uint8Array([0x25, 0x50, 0x44, 0x46]), {
          status: 200,
          headers: {'Content-Type': 'application/pdf'},
        }),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const listed = await client.listAttachments('conn-1', 'quotes', 'q-1')
    expect(listed).toHaveLength(1)
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/quotes/q-1/attachments',
    )

    const uploaded = await client.uploadAttachment(
      'conn-1',
      'purchase_orders',
      'po-1',
      {
        file_name: 'spec.pdf',
        content_type: 'application/pdf',
        content_base64: Buffer.from('PDF').toString('base64'),
        include_online: true,
      },
      'idem-att-1',
    )
    expect(uploaded.attachment_id).toBe('att-1')
    expect(fetcher.mock.calls[1]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/purchase_orders/po-1/attachments',
    )
    expect(new Headers(fetcher.mock.calls[1]?.[1]?.headers).get('idempotency-key')).toBe(
      'idem-att-1',
    )

    const downloaded = await client.downloadAttachment('conn-1', 'invoices', 'inv-1', 'att-1')
    expect(downloaded.contentType).toBe('application/pdf')
    expect(Array.from(new Uint8Array(downloaded.bytes))).toEqual([0x25, 0x50, 0x44, 0x46])
    expect(fetcher.mock.calls[2]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/invoices/inv-1/attachments/att-1',
    )
  })

  test('supports accounts payable bills, bill_payments, expenses, bill attachments, and AP sync scope', async () => {
    const fetcher = vi.fn<Fetch>().mockImplementation(
      async () =>
        new Response(JSON.stringify({success: true, data: {id: 'ap-1'}}), {
          status: 201,
          headers: {'Content-Type': 'application/json'},
        }),
    )
    const client = new AccountingKitClient({
      apiKey: 'acct_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    await client.createResource(
      'conn-1',
      'bills',
      {
        external_reference: 'bill-1',
        contact_id: 'vendor-1',
        line_items: [{description: 'Cloud Hosting', quantity: '1', unit_amount: '250.00'}],
      },
      'idem-bill-1',
    )
    await client.createResource(
      'conn-1',
      'bill_payments',
      {
        external_reference: 'bpay-1',
        bill_id: 'bill-1',
        account_id: 'bank-1',
        amount: '250.00',
        date: '2026-12-05',
      },
      'idem-bpay-1',
    )
    await client.createResource(
      'conn-1',
      'expenses',
      {
        external_reference: 'exp-1',
        account_id: 'card-1',
        date: '2026-12-04',
        amount: '49.00',
      },
      'idem-exp-1',
    )
    await client.uploadAttachment(
      'conn-1',
      'bills',
      'bill-1',
      {
        file_name: 'vendor-bill.pdf',
        content_type: 'application/pdf',
        content_base64: Buffer.from('PDF').toString('base64'),
      },
      'idem-bill-att-1',
    )
    await client.syncConnection('conn-1', 'idem-sync-bills', 'bills')
    await client.runAutomation(
      {connection_id: 'conn-1', recipe: 'bill.create', input: {external_reference: 'bill-2'}},
      'idem-auto-bill',
    )

    expect(fetcher.mock.calls.map(call => call[0])).toEqual([
      'https://api.example.test/v1/connections/conn-1/bills',
      'https://api.example.test/v1/connections/conn-1/bill_payments',
      'https://api.example.test/v1/connections/conn-1/expenses',
      'https://api.example.test/v1/connections/conn-1/bills/bill-1/attachments',
      'https://api.example.test/v1/connections/conn-1/sync',
      'https://api.example.test/v1/automations',
    ])
    expect(JSON.parse(fetcher.mock.calls[4]?.[1]?.body as string)).toEqual({
      scope: 'bills',
      emit_invoice_snapshots: false,
    })
  })

  test('lists, creates, and revokes connection-scoped MCP tokens', async () => {
    const fetcher = vi
      .fn<Fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: [
              {
                mcp_token_id: 'tok-1',
                connection_id: 'conn-1',
                environment: 'test',
                name: 'Claude Read',
                permission_preset: 'read_only',
                allowed_resources: ['invoices'],
                prefix: 'mcp_test_12345678',
                last_four: 'abcd',
                endpoint_url: 'https://api.example.test/mcp/connections/conn-1',
                expires_at: null,
                last_used_at: null,
                revoked_at: null,
                created_at: '2026-12-05T00:00:00Z',
              },
            ],
          }),
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            data: {
              mcp_token_id: 'tok-2',
              connection_id: 'conn-1',
              environment: 'test',
              name: 'AR Agent',
              permission_preset: 'read_write',
              allowed_resources: ['contacts', 'invoices'],
              prefix: 'mcp_test_87654321',
              last_four: 'wxyz',
              endpoint_url: 'https://api.example.test/mcp/connections/conn-1',
              expires_at: '2027-01-04T00:00:00Z',
              last_used_at: null,
              revoked_at: null,
              created_at: '2026-12-05T00:00:00Z',
              secret: 'mcp_test_87654321.secret',
            },
          }),
          {status: 201},
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({success: true, message: 'MCP token revoked successfully'})),
      )

    const client = new AccountingKitClient({
      apiKey: 'acct_test_key',
      baseUrl: 'https://api.example.test',
      fetch: asFetch(fetcher),
    })

    const listed = await client.listMcpTokens('conn-1')
    expect(listed).toHaveLength(1)
    expect(listed[0]?.mcp_token_id).toBe('tok-1')
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/mcp-tokens',
    )

    const created = await client.createMcpToken('conn-1', {
      name: 'AR Agent',
      permission_preset: 'read_write',
      allowed_resources: ['contacts', 'invoices'],
      expires_in_days: 30,
    })
    expect(created.secret).toBe('mcp_test_87654321.secret')
    expect(fetcher.mock.calls[1]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/mcp-tokens',
    )
    expect(fetcher.mock.calls[1]?.[1]?.method).toBe('POST')
    expect(JSON.parse(fetcher.mock.calls[1]?.[1]?.body as string)).toEqual({
      name: 'AR Agent',
      permission_preset: 'read_write',
      allowed_resources: ['contacts', 'invoices'],
      expires_in_days: 30,
    })

    await client.revokeMcpToken('conn-1', 'tok-2')
    expect(fetcher.mock.calls[2]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/mcp-tokens/tok-2',
    )
    expect(fetcher.mock.calls[2]?.[1]?.method).toBe('DELETE')
  })
})

describe('AccountingKit webhook verification', () => {
  test('verifies the exact raw body and constructs the event inside the replay window', () => {
    const timestamp = 1_787_756_000
    const secret = 'whsec_test'
    const body = JSON.stringify({
      id: 'event-1',
      type: 'invoice.paid',
      environment_id: '6cbb3e89-241f-4af8-adb3-bb4de3a17bf2',
      created_at: '2026-08-26T12:00:00.000Z',
      data: {invoice: {provider_id: 'invoice-1'}},
    })
    const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')
    const header = `t=${timestamp},v1=${signature}`
    const options = {now: new Date(timestamp * 1000)}

    expect(verifyWebhookSignature(body, header, secret, options)).toBe(true)
    expect(constructWebhookEvent(body, header, secret, options)).toMatchObject({
      id: 'event-1',
      type: 'invoice.paid',
    })
    expect(verifyWebhookSignature(`${body} `, header, secret, options)).toBe(false)
  })

  test('rejects stale and malformed signatures', () => {
    expect(
      verifyWebhookSignature('{}', 't=1,v1=not-hex', 'whsec_test', {
        now: new Date(1_000),
      }),
    ).toBe(false)
    expect(
      verifyWebhookSignature('{}', `t=1,v1=${'0'.repeat(64)}`, 'whsec_test', {
        now: new Date(1_000_000),
      }),
    ).toBe(false)
  })

  test('accepts every webhook event type and rejects malformed payloads', () => {
    const timestamp = 1_787_756_000
    const secret = 'whsec_test'
    const options = {now: new Date(timestamp * 1000)}
    expectTypeOf<(typeof WEBHOOK_EVENT_TYPES)[number]>().toEqualTypeOf<CustomerWebhookEventType>()
    for (const eventType of WEBHOOK_EVENT_TYPES) {
      const body = JSON.stringify({
        id: `event-${eventType}`,
        type: eventType,
        environment_id: '6cbb3e89-241f-4af8-adb3-bb4de3a17bf2',
        created_at: '2026-08-26T12:00:00.000Z',
        data: {},
      })
      const sig = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')
      expect(constructWebhookEvent(body, `t=${timestamp},v1=${sig}`, secret, options).type).toBe(
        eventType,
      )
    }

    const badBody = JSON.stringify({
      id: 'event-bad',
      type: 'unknown.event',
      environment_id: '6cbb3e89-241f-4af8-adb3-bb4de3a17bf2',
      created_at: '2026-08-26T12:00:00.000Z',
      data: {},
    })
    const badSig = createHmac('sha256', secret).update(`${timestamp}.${badBody}`).digest('hex')
    expect(() =>
      constructWebhookEvent(badBody, `t=${timestamp},v1=${badSig}`, secret, options),
    ).toThrow(AccountingKitError)
  })
})
