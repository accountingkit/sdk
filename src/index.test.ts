import {createHmac} from 'node:crypto'
import {describe, expect, test, vi} from 'bun:test'
import {
  AccountingKitClient,
  AccountingKitError,
  constructWebhookEvent,
  verifyWebhookSignature,
  type CustomerWebhookEventType,
} from './index'

const WEBHOOK_EVENT_TYPES: readonly CustomerWebhookEventType[] = [
  'connection.created',
  'connection.updated',
  'connection.disconnected',
  'sync.completed',
  'invoice.updated',
  'invoice.payment_changed',
  'invoice.paid',
  'invoice.due_soon',
  'invoice.overdue',
  'quote.updated',
  'quote.status_changed',
  'automation.succeeded',
  'automation.failed',
]

describe('AccountingKitClient', () => {
  test('fetches P&L with explicit dates and basis as a read-only request', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(new Response(JSON.stringify({success: true, data: {currency: 'USD'}})))
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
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
  test('reads connection capabilities without a mutation or idempotency key', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(new Response(JSON.stringify({success: true, data: {resources: []}})))
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
    })
    expect(await client.getCapabilities('connection id')).toMatchObject({resources: []})
    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%20id/capabilities',
    )
    expect(fetcher.mock.calls[0]?.[1]?.method).toBe('GET')
    expect(new Headers(fetcher.mock.calls[0]?.[1]?.headers).has('Idempotency-Key')).toBe(false)
  })
  test('discovers installed and planned accounting providers', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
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
      fetch: fetcher as unknown as typeof fetch,
    })

    const providers = await client.listProviders()

    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.example.test/v1/providers')
    expect(providers.map(provider => provider.availability)).toEqual(['available', 'coming_soon'])
  })

  test('sends bearer authentication and idempotency headers', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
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
      fetch: fetcher as unknown as typeof fetch,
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

  test('returns pagination metadata with normalized resources', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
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
      fetch: fetcher as unknown as typeof fetch,
    })

    const result = await client.listResources('connection id', 'invoices', {page: 2, limit: 10})

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/connection%20id/invoices?page=2&limit=10',
    )
    expect(result.meta.total_records).toBe(12)
  })

  test('throws a structured error without exposing credentials', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(
          JSON.stringify({success: false, code: 'RATE_LIMITED', message: 'Try again later'}),
          {status: 429, headers: {'X-Request-ID': 'request-1'}},
        ),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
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
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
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
      fetch: fetcher as unknown as typeof fetch,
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
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockImplementation(
        async () =>
          new Response(JSON.stringify({success: true, data: {operation_id: 'operation-1'}}), {
            headers: {'Content-Type': 'application/json'},
          }),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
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
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(JSON.stringify({success: true, data: {operation_id: 'sync-1'}}), {
          status: 202,
          headers: {'Content-Type': 'application/json'},
        }),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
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
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(JSON.stringify({success: true, data: {operation_id: 'operation-1'}}), {
          status: 202,
          headers: {'Content-Type': 'application/json'},
        }),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
    })

    await client.syncConnection('connection-1', 'bootstrap-1', 'invoices', true)

    expect(JSON.parse(fetcher.mock.calls[0]?.[1]?.body as string)).toEqual({
      scope: 'invoices',
      emit_invoice_snapshots: true,
    })
  })

  test('lists terminal webhook deliveries for operational recovery', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
        new Response(JSON.stringify({success: true, data: []}), {
          headers: {'Content-Type': 'application/json'},
        }),
      )
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
    })

    await client.listWebhookDeliveries({state: 'dead_letter', limit: 50})

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/webhook-deliveries?state=dead_letter&limit=50',
    )
  })

  test('calls quote.get_online_url and invoice.email provider actions', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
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
    const client = new AccountingKitClient({
      apiKey: 'aa_test_secret',
      baseUrl: 'https://api.example.test',
      fetch: fetcher as unknown as typeof fetch,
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
  })

  test('provisions a zero-setup test Sandbox Ledger connection', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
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
      fetch: fetcher as unknown as typeof fetch,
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
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
      .mockResolvedValue(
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
      fetch: fetcher as unknown as typeof fetch,
    })

    await client.listResources('conn-1', 'credit_notes', {
      status: 'authorised',
      credit_type: 'accounts_payable',
    })

    expect(fetcher.mock.calls[0]?.[0]).toBe(
      'https://api.example.test/v1/connections/conn-1/credit_notes?status=authorised&credit_type=accounts_payable',
    )
  })

  test('lists, uploads, and downloads attachments on quotes, purchase_orders, and invoices', async () => {
    const fetcher = vi
      .fn<(input: string | URL | Request, init?: RequestInit) => Promise<Response>>()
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
      fetch: fetcher as unknown as typeof fetch,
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

  test('accepts every webhook event type declared in contracts and rejects malformed payloads', () => {
    const timestamp = 1_787_756_000
    const secret = 'whsec_test'
    const options = {now: new Date(timestamp * 1000)}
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
