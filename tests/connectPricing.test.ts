import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * Connect pricing is operator-managed and server-authoritative. These guards
 * keep the Vue surface on the documented endpoints, behind the existing
 * integration permissions, ahead of the dynamic provider route, and honest
 * about unknown pricing.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const service = source('../src/services/connectService.ts')
const types = source('../src/types/connect.ts')
const page = source('../src/pages/platform/connect/PlatformConnectPricingPage.vue')
const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')

test('pricing service calls only the documented platform endpoints', () => {
  assert.match(
    service,
    /fetchPlatformConnectPricingRules[\s\S]*api\.get<ConnectPricingRulesResponse>\(`\$\{PLATFORM\}\/pricing-rules`, params\)/,
  )
  assert.match(
    service,
    /createPlatformConnectPricingRule[\s\S]*api\.post<\{ rule: ConnectPricingRule \}>\(`\$\{PLATFORM\}\/pricing-rules`, payload\)/,
  )
  assert.match(
    service,
    /updatePlatformConnectPricingRule[\s\S]*api\.patch<\{ rule: ConnectPricingRule \}>\(`\$\{PLATFORM\}\/pricing-rules\/\$\{id\}`, payload\)/,
  )
  assert.match(
    service,
    /deletePlatformConnectPricingRule[\s\S]*api\.delete<void>\(`\$\{PLATFORM\}\/pricing-rules\/\$\{id\}`\)/,
  )
  assert.doesNotMatch(service, /\$\{TENANT\}\/pricing/)
})

test('pricing types carry versioned rule facts and keep usage filters client-free', () => {
  assert.match(types, /export interface ConnectPricingRule \{[\s\S]*source_url: string \| null/)
  assert.match(types, /export interface ConnectPricingRule \{[\s\S]*verification_status: ConnectPricingVerificationStatus/)
  assert.match(types, /export interface ConnectPricingRule \{[\s\S]*version: number/)
  assert.match(types, /export type ConnectPricingVerificationStatus = 'unknown' \| 'unverified' \| 'verified'/)

  const usageQuery = types.slice(
    types.indexOf('export interface ConnectUsageQuery'),
    types.indexOf('export interface ConnectUsageBreakdown'),
  )
  assert.doesNotMatch(usageQuery, /unit_price|estimated_cost|cost_kind/)
})

test('pricing page uses the service and gates writes by permission', () => {
  assert.doesNotMatch(page, /api\.(get|post|patch|put|delete)/)
  assert.match(page, /fetchPlatformConnectPricingRules\(\)/)
  assert.match(page, /createPlatformConnectPricingRule\(payload\)/)
  assert.match(page, /updatePlatformConnectPricingRule\(editing\.value\.id, payload\)/)
  assert.match(page, /deletePlatformConnectPricingRule\(rule\.id\)/)
  assert.match(page, /canManage = computed\(\(\) => can\('integrations_admin\.manage'\)\)/)
  assert.match(page, /v-if="canManage"/)
  assert.match(page, /connect\.pricing\.unknownCost/)
})

test('pricing route precedes the dynamic provider route with the right guard', () => {
  assert.match(
    router,
    /path: 'platform\/connect\/pricing',[\s\S]*name: 'platform\.connect\.pricing',[\s\S]*PlatformConnectPricingPage\.vue[\s\S]*permission: 'integrations_admin\.view'/,
  )
  assert.ok(
    router.indexOf("name: 'platform.connect.pricing'") < router.indexOf("name: 'platform.connect.detail'"),
    'the pricing route must precede the dynamic provider route',
  )
})

test('pricing navigation uses existing permissions and localized labels', () => {
  assert.match(
    navigation,
    /key: 'platform-connect-pricing',[\s\S]*labelKey: 'nav\.platformConnectPricing',[\s\S]*to: '\/platform\/connect\/pricing'[\s\S]*permission: 'integrations_admin\.view'/,
  )
})

test('pricing messages exist in English and Arabic', () => {
  const keys = Object.keys(en).filter(
    (key) => key.startsWith('connect.pricing.') || key === 'nav.platformConnectPricing',
  )

  assert.equal(new Set(keys).size, keys.length, 'pricing message keys are unique')
  assert.ok(keys.length > 20, 'the pricing surface has translated fields, statuses and empty states')

  for (const key of keys) {
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})
