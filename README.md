# @accountingkit/sdk

These examples target SDK 0.3.0. Check the available version with
`npm view @accountingkit/sdk version` before using them.

Official TypeScript SDK and webhook signature verification helpers for the
[AccountingKit](https://accountingkit.dev) unified accounting API.

Supports QuickBooks Online, Xero, Oracle NetSuite, Sage Intacct, FreshBooks, Wave,
[Zoho Books](https://docs.accountingkit.dev/docs/integrations/zoho-books),
[Odoo Accounting](https://docs.accountingkit.dev/docs/integrations/odoo),
[Dynamics 365 Business Central](https://docs.accountingkit.dev/docs/integrations/business-central),
[Pennylane (preview)](https://docs.accountingkit.dev/docs/integrations/pennylane),
[sevdesk (preview)](https://docs.accountingkit.dev/docs/integrations/sevdesk),
[Exact Online (preview)](https://docs.accountingkit.dev/docs/integrations/exact-online),
[Holded (preview)](https://docs.accountingkit.dev/docs/integrations/holded),
[DualEntry (preview)](https://docs.accountingkit.dev/docs/integrations/dualentry),
[Rillet (preview)](https://docs.accountingkit.dev/docs/integrations/rillet),
[Acumatica (preview)](https://docs.accountingkit.dev/docs/integrations/acumatica),
[Campfire (preview)](https://docs.accountingkit.dev/docs/integrations/campfire),
[MYOB (preview)](https://docs.accountingkit.dev/docs/integrations/myob),
[Fortnox (preview)](https://docs.accountingkit.dev/docs/integrations/fortnox),
[Moneybird (preview)](https://docs.accountingkit.dev/docs/integrations/moneybird),
[FreeAgent (preview)](https://docs.accountingkit.dev/docs/integrations/freeagent),
[Lexware Office](https://docs.accountingkit.dev/docs/integrations/lexware-office), and the built-in
`test`-mode Sandbox Ledger through one typed client with idempotent writes, durable workflows, and
signed lifecycle webhooks. The
[Sage Business Cloud Accounting preview](https://docs.accountingkit.dev/docs/integrations/sage-accounting)
uses `sage_accounting` for UK and Irish businesses. Use `readSageAccounting` for live JSON and
`writeSageAccounting` for idempotent queued writes. `client.sageAccounting(connectionId)` binds
custom TypeScript actions, page iteration and checkpointed sync handlers to one business.
[Examples and limits](https://docs.accountingkit.dev/docs/integrations/sage-accounting#native-sage-requests)
cover scopes, change cursors and retries.

For QuickBooks Online, `createResource` and `updateResource` accept `provider_data` with Intuit's
field names. Updates keep the fields you omit. See the
[provider-native guide](https://docs.accountingkit.dev/docs/provider-native-quickbooks-online).

For QuickBooks Online and Xero, pass `updated_since` to
`listResources(connectionId, 'credit_notes', query)` to filter cached credits by provider update
time. Use `downloadProviderPdf` with the AccountingKit ID or `downloadProviderPdfByProviderId` with
the provider ID, such as `CreditMemo:73` on QuickBooks Online. Both accept
`credit_note.download_pdf` on QuickBooks Online, Xero and Zoho Books and return an `ArrayBuffer`.
QuickBooks Online also accepts `payment.download_pdf`, `sales_receipt.download_pdf` and
`refund_receipt.download_pdf`. See the
[polling and PDF examples](https://docs.accountingkit.dev/docs/integrations/xero#polling-for-changed-credit-notes).

For sevdesk, use Hosted Connect or call `authorizeSevdesk` on your server with a one-time connect
token and the administrator API token. Use `readSevdesk` for live v1 JSON and `writeSevdesk` to
queue a native action with an idempotency key. Test with a separate trial account.

For Zoho Books, use `getZohoBooksActions(connectionId)` to discover permitted actions.
`readZohoBooks` returns live records. `writeZohoBooks` takes an idempotency key and returns a queued
operation. The [action guide](https://docs.accountingkit.dev/docs/provider-native-zoho-books) covers
opt-in permissions, credit note refunds, delivery and confirmation. `allocateCreditNote`,
`uploadAttachment` and `provider_options.zoho_books.custom_fields` also work with Zoho Books.
`createZohoBooksWebhookSecret` returns a secret and the URLs to add to
[Zoho Books webhooks](https://docs.accountingkit.dev/docs/integrations/zoho-books#receive-zoho-books-webhooks).

For Pennylane, call `getPennylaneActions(connectionId)` to see enabled actions and schedules. Use
`readPennylane` for a live response and `listPennylaneChanges` to page through a cached sync.
`writePennylane` requires confirmation and an idempotency key. The
[connection guide](https://docs.accountingkit.dev/docs/integrations/pennylane) covers company
authorization, permissions and cursor handling.

## Installation

```bash
npm install @accountingkit/sdk
```

Requires Node.js 24+, Bun, or any runtime with global `fetch` and `node:crypto`. Zero runtime
dependencies.

## Quick start (60-second test Sandbox Ledger)

```ts
import {AccountingKitClient} from '@accountingkit/sdk'

const apiKey = process.env.ACCOUNTINGKIT_API_KEY
if (!apiKey?.startsWith('acct_test_')) throw new Error('Set a test API key')
const response = await fetch('https://api.accountingkit.dev/v1/me', {
  headers: {Authorization: `Bearer ${apiKey}`},
  redirect: 'error',
})
if (!response.ok) throw new Error(`Access check failed (HTTP ${response.status})`)
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
const body: unknown = await response.json()
const access = isRecord(body) ? body.data : null
if (!isRecord(access) || access.environment !== 'test') throw new Error('Expected test access')
const permissions = access.permissions
if (!isRecord(permissions) || permissions.provider_operations !== true)
  throw new Error('Check test access in the console')

const accounting = new AccountingKitClient({apiKey})
const demo = 'sandbox-demo-01'
const existing = (await accounting.listConnections()).find(
  c => c.provider === 'sandbox' && c.external_account_id === demo && c.status === 'active',
)
if (!existing && permissions.create_sandbox !== true)
  throw new Error('Check the test connection limit')
const connection =
  existing ?? (await accounting.createSandboxConnection({external_account_id: demo}))
await accounting.getCapabilities(connection.connection_id)
const invoices = await accounting.listResources(connection.connection_id, 'invoices')
const contacts = await accounting.listResources(connection.connection_id, 'contacts')
const contact = contacts.data[0]
if (!contact) throw new Error('No sandbox contact found')

const invoice = await accounting.createResource(
  connection.connection_id,
  'invoices',
  {
    external_reference: 'order_10042',
    contact_id: contact.provider_id,
    status: 'authorised',
    due_date: '2026-12-31',
    line_items: [{description: 'Annual platform plan', quantity: 1, unit_amount: 1200}],
  },
  'invoice-order-10042',
)
```

The example uses HTTP for the access check so it works with SDK 0.2.0. In builds that include
`getMe()`, `await accounting.getMe()` returns the same access data directly.

## Upgrading from 0.2.0 to 0.3.0

A dependency on `^0.2.0` stays on the 0.2 line. Check the registry version before upgrading. Keep
using the flat client for existing calls. Review exhaustive switches and narrow returned records
where you rely on a specific provider, resource, action or webhook type. The unions now include
`job` tracking categories, `credit_notes` as an attachment parent and the signed `acumatica.push`
event. Connect sessions accept omitted `metadata` and `retention_mode` through
`CreateApiConnectSessionInput`.

Use `accounting.connection(connectionId)` for resource-specific TypeScript checks. Its `invoices`,
`contacts`, `payments` and `resource(type)` methods check filters and write bodies. The existing
flat methods still accept broader inputs. For native writes, pass the provider payload in
`provider_data`. Check capabilities and scopes for each connection.

To look up an invoice by reference, one filtered request distinguishes a unique match from a missing
or ambiguous reference.

```ts
import type {AccountingKitClient} from '@accountingkit/sdk'

export async function cachedInvoiceId(client: AccountingKitClient, id: string, reference: string) {
  const match = await client.connection(id).invoices.findByReference(reference)
  if (match.kind === 'cache_miss') return null
  if (match.kind === 'ambiguous') throw new Error(`Found ${match.count} matching invoices`)
  return match.invoice.id
}
```

`findByNumber` uses the same three outcomes. A `cache_miss` cannot establish deletion or authorize a
write. Use a live read on zero-retention connections. `getByProviderId` reads live by default. A
positive `maxAgeSeconds` allows a sufficiently fresh cached record where supported.

Keep `list` for page numbers and exact totals. For sequential exports, pass a positive `maxPages` to
`pages` and await each upsert inside the loop. The `checkpoint` callback runs on the next iteration.
Save its opaque cursor with the same connection, resource, filters and inclusive `updated_since`
cutoff. Resume from the last acknowledged cursor after interruption. A null cursor marks completion.
Advance the high-water timestamp only after all writes succeed, overlap runs, deduplicate by
connection, resource and provider ID, and reconcile periodically for late or missing timestamps.

Clients now hide credentials during serialization, reject redirects and report malformed success
responses as `INVALID_RESPONSE`. Use `withOptions` for cancellation, deadlines and opt-in GET
retries. For a queued submission, pass the returned `operation_id` to `waitForOperation` and inspect
the terminal state. An abort or timeout stops waiting and cannot undo a submission.
`write_outcome_pending` can arrive without an operation ID. Respect the retry delay and use the
original body and idempotency key only when replay is supported. For `write_outcome_unknown`, stop
and reconcile.

## Dynamics 365 Business Central

Configure a
[Microsoft Entra Web app](https://docs.accountingkit.dev/docs/integrations/business-central) in
Test. Use the server-side client from the quick start with a Test key and an allowlisted return URL.
Open `connect_url` in the user's browser and select a company in a Business Central sandbox.

```ts
const {connect_url} = await accounting.createConnectSession({
  provider: 'business_central',
  external_account_id: 'customer_6741',
  redirect_uri: 'https://app.example.com/accounting/complete',
  retention_mode: 'cached',
  metadata: {},
})
```

After authorization, use `accounting.getCapabilities(connectionId)` to confirm access. Sales
invoices and quotes are created as drafts. Use a separate Entra app and Live key for production.

## Fortnox private preview

Use `client.fortnox(connectionId)` for scoped JSON requests, custom actions and paginated syncs.
Handlers run in your application. See the
[Fortnox guide](https://docs.accountingkit.dev/docs/integrations/fortnox) for checkpoint recovery
and test company setup.

```ts
const fortnox = client.fortnox(connectionId)
for await (const customers of fortnox.pages({path: 'customers'}, 'Customers')) {
  await saveCustomers(customers)
}
```

## Campfire private preview

Use `writeCampfire` to submit an invoice, supplier bill or journal entry for approval. See the
[Campfire guide](https://docs.accountingkit.dev/docs/integrations/campfire) for permissions and
retries.

```ts
const operation = await client.writeCampfire(
  connectionId,
  {
    action: 'create_journal_entry',
    posting: 'proposal',
    journal_entry: {
      entity_id: '54',
      date: '2026-12-31',
      currency: 'USD',
      ref_number: 'accrual-2026-12',
      lines: [
        {account_id: '812', debit: 1200},
        {account_id: '437', credit: 1200},
      ],
    },
  },
  'accrual-2026-12',
)
```

After the operation has succeeded, call `getCampfireWrite(connectionId, operation.operation_id)` to
see whether the draft is still `pending_approval`.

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
