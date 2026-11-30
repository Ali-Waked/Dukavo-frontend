import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * The merchant Connect policy is server-authoritative. These guards keep the
 * Vue surface on the audited store-scoped endpoints, behind the existing
 * integration permission, and free of a second local policy engine.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const service = source('../src/services/connectService.ts')
const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')
const page = source('../src/pages/connect/ConnectPolicyPage.vue')
const types = source('../src/types/connect.ts')

test('merchant policy service calls only the store-scoped Connect endpoints', () => {
  assert.match(
    service,
    /fetchMerchantConnectPolicy[\s\S]*api\.get<MerchantConnectPolicyStatus>\(`\$\{TENANT\}\/stores\/\$\{storeId\}\/policy`, \{ scope \}\)/,
  )
  assert.match(
    service,
    /updateMerchantConnectPolicy[\s\S]*api\.patch<MerchantConnectPolicyStatus>\([\s\S]*\$\{TENANT\}\/stores\/\$\{storeId\}\/policy[\s\S]*params: \{ scope \}/,
  )
  assert.equal(service.includes('/platform/connect/stores'), false)
  assert.match(types, /export interface MerchantConnectPolicyPayload/)
  assert.match(types, /merchant_policy\?: MerchantConnectPolicyStatus/)
})

test('the policy route is merchant-only and precedes the dynamic provider route', () => {
  const policyAt = router.indexOf("name: 'connect.policy'")
  const providerAt = router.indexOf("name: 'connect.providers.show'")
  assert.notEqual(policyAt, -1)
  assert.notEqual(providerAt, -1)
  assert.ok(policyAt < providerAt, 'the literal policy route must win over :provider')

  const block = router.slice(router.lastIndexOf('{', policyAt), router.indexOf('\n        },', policyAt))
  assert.ok(block.includes("permission: 'integrations.view'"))
  assert.ok(block.includes("titleKey: 'connect.policy.title'"))
  assert.ok(block.includes("import('@/pages/connect/ConnectPolicyPage.vue')"))

  assert.ok(navigation.includes("key: 'connect-policy'"))
  assert.ok(navigation.includes("to: '/connect/policy'"))
  assert.ok(navigation.includes("permission: 'integrations.view'"))
})

test('the policy page edits configuration and renders server decisions only', () => {
  assert.ok(page.includes("can('integrations.manage')"))
  assert.ok(page.includes('fetchMerchantConnectPolicy(Number(storeId.value), scope.value)'))
  assert.ok(page.includes('updateMerchantConnectPolicy(Number(storeId.value)'))
  assert.ok(page.includes('provider.decision.allowed'))
  assert.ok(page.includes('status.effective_settings'))
  assert.ok(page.includes('status.value?.platform_policy'))
  assert.equal(page.includes('allowed === true'), false)
  assert.equal(page.includes('blockedOperations.includes('), true)
})

test('merchant policy copy is complete in both locales', () => {
  const keys = Object.keys(en).filter((key) => key.startsWith('connect.policy.') || key === 'nav.connectPolicy')
  assert.ok(keys.length > 30, 'expected the full merchant policy catalogue')
  assert.ok('nav.connectPolicy' in ar)

  for (const key of keys) {
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((en as Record<string, string>)[key]?.trim(), `empty English message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})
