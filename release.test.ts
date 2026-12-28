import {expect, expectTypeOf, test} from 'bun:test'
import {
  AccountingKitClient,
  type CreateApiConnectSessionInput,
  type ResourceTypeMap,
} from './src/index.js'

test('serializing a client never reveals its key', () => {
  const marker = crypto.randomUUID()
  const client = new AccountingKitClient({apiKey: marker})
  expect(JSON.stringify(client).includes(marker)).toBe(false)
  expect(Bun.inspect(client).includes(marker)).toBe(false)
})

test('request types distinguish optional defaults and invalid filters and writes', () => {
  expectTypeOf<{
    provider: 'xero'
    external_account_id: string
    redirect_uri: string
  }>().toExtend<CreateApiConnectSessionInput>()
  type Invoice = ResourceTypeMap['invoices']
  expectTypeOf<{contatc_id: string}>().not.toExtend<Invoice['create']>()
  expectTypeOf({}).not.toExtend<Invoice['search']>()
  expectTypeOf<{credit_type: 'accounts_payable'}>().not.toExtend<Invoice['list']>()
})
