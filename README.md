# @accountingkit/sdk

Official TypeScript SDK and webhook signature verification helpers for the
[AccountingKit](https://accountingkit.dev) unified accounting API.

Supports Xero, QuickBooks Online, Oracle NetSuite, Sage Intacct, FreshBooks, Wave, and the built-in
`test`-mode Sandbox Ledger through one typed client with idempotent writes, durable workflows, and
signed lifecycle webhooks.

## Installation

```bash
npm install @accountingkit/sdk
```

Requires Node.js 20+, Bun, or any runtime with global `fetch` and `node:crypto`. Zero runtime
dependencies.

## Quick start (60-second test Sandbox Ledger)

```ts
import {AccountingKitClient} from '@accountingkit/sdk'

const accounting = new AccountingKitClient({
  apiKey: process.env.ACCOUNTINGKIT_API_KEY!,
})

// Provision a pre-seeded test Sandbox Ledger with zero OAuth setup
const connection = await accounting.createSandboxConnection(
  {external_account_id: 'demo-tenant-01'},
  'sandbox-demo-01',
)

const contacts = await accounting.listResources(connection.connection_id, 'contacts')

const invoice = await accounting.createResource(
  connection.connection_id,
  'invoices',
  {
    external_reference: 'order_10042',
    contact_id: contacts.data[0]!.provider_id,
    status: 'authorised',
    due_date: '2026-12-31',
    line_items: [{description: 'Annual platform plan', quantity: 1, unit_amount: 1200}],
  },
  'invoice-order-10042',
)
```

## Verify signed webhooks

Always pass the exact raw request body bytes (or raw UTF-8 string) before JSON parsing:

```ts
import {ACCOUNTINGKIT_WEBHOOK_SIGNATURE_HEADER, constructWebhookEvent} from '@accountingkit/sdk'

const event = constructWebhookEvent(
  rawBody,
  request.headers.get(ACCOUNTINGKIT_WEBHOOK_SIGNATURE_HEADER) ?? '',
  process.env.ACCOUNTINGKIT_WEBHOOK_SECRET!,
)
```

## Documentation

- API reference: https://docs.accountingkit.dev/docs/api-reference
- Quickstart: https://docs.accountingkit.dev/docs/quickstart
- Webhooks: https://docs.accountingkit.dev/docs/webhooks
- Support: hello@accountingkit.dev
