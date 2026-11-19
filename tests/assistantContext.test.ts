import assert from 'node:assert/strict'
import test from 'node:test'
import {
  assistantModuleForPath,
  assistantRecordForPath,
  assistantUnavailableKey,
  buildAssistantContextHint,
  isAssistantPath,
  normaliseAssistantPath,
  writableMemoryScopes,
} from '../src/lib/assistantContext.ts'

test('a path is reduced to a query-free, hash-free internal path', () => {
  assert.equal(normaliseAssistantPath('/products?page=2'), '/products')
  assert.equal(normaliseAssistantPath('/orders/12#items'), '/orders/12')
  assert.equal(normaliseAssistantPath('https://dukavo.test/products?x=1'), '/products')
})

test('anything that is not a same-application path is refused', () => {
  assert.equal(normaliseAssistantPath('products'), null)
  assert.equal(normaliseAssistantPath('javascript:alert(1)'), null)
  assert.equal(normaliseAssistantPath(''), null)
  assert.equal(normaliseAssistantPath(null), null)
})

test('merchant modules come from the closed list, not from the first segment blindly', () => {
  assert.equal(assistantModuleForPath('merchant', '/products/blue-shirt'), 'products')
  assert.equal(assistantModuleForPath('merchant', '/bundles'), 'products')
  assert.equal(assistantModuleForPath('merchant', '/conversations/42'), 'conversations')
  assert.equal(assistantModuleForPath('merchant', '/unknown-surface'), null)
})

test('platform modules are a different closed list', () => {
  assert.equal(assistantModuleForPath('platform', '/platform/tenants/7'), 'dashboard')
  assert.equal(assistantModuleForPath('platform', '/tenants/7'), 'tenants')
  assert.equal(assistantModuleForPath('platform', '/products'), null)
})

test('a record is only attached when the route carries the numeric id the API uses', () => {
  assert.deepEqual(assistantRecordForPath('merchant', '/customers/42'), {
    record_type: 'customer',
    record_id: 42,
  })
  assert.equal(assistantRecordForPath('merchant', '/products/blue-shirt'), null)
  assert.equal(assistantRecordForPath('merchant', '/orders/ORD-1001'), null)
  assert.deepEqual(assistantRecordForPath('platform', '/tenants/7'), {
    record_type: 'tenant',
    record_id: 7,
  })
})

test('a route param can supply the numeric id without guessing', () => {
  assert.deepEqual(assistantRecordForPath('merchant', '/customers/42', { id: '42' }), {
    record_type: 'customer',
    record_id: 42,
  })
  assert.deepEqual(assistantRecordForPath('merchant', '/customers/42', { id: 'not-a-number' }), {
    record_type: 'customer',
    record_id: 42,
  })
})

test('the hint always carries the route and locale, and a module when known', () => {
  const hint = buildAssistantContextHint({
    scope: 'merchant',
    path: '/orders/12?tab=items',
    locale: 'ar',
  })

  assert.deepEqual(hint, {
    module: 'orders',
    route: '/orders/12',
    locale: 'ar',
  })
})

test('an unknown route still sends its path but never invents a module', () => {
  const hint = buildAssistantContextHint({
    scope: 'merchant',
    path: '/mystery-page',
    locale: 'en',
  })

  assert.deepEqual(hint, { route: '/mystery-page', locale: 'en' })
})

test('the assistant page is never its own context', () => {
  assert.equal(isAssistantPath('/ai/assistant'), true)
  assert.equal(isAssistantPath('/platform/assistant?from=/orders'), true)
  assert.equal(isAssistantPath('/ai/assistant/extra'), false)
  assert.equal(isAssistantPath('/orders'), false)
})

test('writable memory scopes follow the capability rules, not the page', () => {
  assert.deepEqual(
    writableMemoryScopes('merchant', { canApprove: false, hasStore: false }),
    ['user'],
  )
  assert.deepEqual(
    writableMemoryScopes('merchant', { canApprove: false, hasStore: true }),
    ['user', 'store'],
  )
  assert.deepEqual(
    writableMemoryScopes('merchant', { canApprove: true, hasStore: true }),
    ['user', 'store', 'tenant'],
  )
  assert.deepEqual(
    writableMemoryScopes('platform', { canApprove: true, hasStore: true }),
    ['user'],
  )
})

test('every server reason maps to an honest, translated explanation', () => {
  assert.equal(assistantUnavailableKey('plan_excludes_assistant'), 'assistant.status.notEntitled')
  assert.equal(assistantUnavailableKey('subscription_unverifiable'), 'assistant.status.notEntitled')
  assert.equal(assistantUnavailableKey('no_provider'), 'assistant.status.notConfigured')
  assert.equal(assistantUnavailableKey('feature_disabled'), 'assistant.status.disabled')
  assert.equal(assistantUnavailableKey('master_switch_off'), 'assistant.status.platformControlled')
  assert.equal(assistantUnavailableKey('platform_flag_off'), 'assistant.status.platformControlled')
  assert.equal(assistantUnavailableKey('context_flag_off'), 'assistant.status.disabled')
  assert.equal(assistantUnavailableKey('rate_limited'), 'assistant.status.rateLimited')
  assert.equal(assistantUnavailableKey('tenant_required'), 'assistant.status.contextRequired')
  assert.equal(assistantUnavailableKey(undefined), 'assistant.status.disabled')
})
