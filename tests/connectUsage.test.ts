import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * Connect usage is a server-authoritative, read-only report. These guards keep
 * the Vue surface on the audited endpoints, behind the existing integration
 * permissions, ahead of the dynamic provider routes, and free of client-side
 * cost or permission decisions.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const service = source('../src/services/connectService.ts')
const types = source('../src/types/connect.ts')
const component = source('../src/components/connect/ConnectUsageReport.vue')
const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')
const tenantPage = source('../src/pages/connect/ConnectUsagePage.vue')
const platformPage = source('../src/pages/platform/connect/PlatformConnectUsagePage.vue')

test('usage service calls only the audited read and export endpoints', () => {
  assert.match(
    service,
    /fetchTenantConnectUsage[\s\S]*api\.get<ConnectUsageSummary>\(`\$\{TENANT\}\/usage`, \{ \.\.\.query \}\)/,
  )
  assert.match(
    service,
    /fetchPlatformConnectUsage[\s\S]*api\.get<ConnectUsageSummary>\(`\$\{PLATFORM\}\/usage`, \{ \.\.\.query \}\)/,
  )
  assert.match(
    service,
    /exportTenantConnectUsage[\s\S]*downloadConnectUsage\(`\$\{TENANT\}\/usage\/export`, query, 'workspace'\)/,
  )
  assert.match(
    service,
    /exportPlatformConnectUsage[\s\S]*downloadConnectUsage\(`\$\{PLATFORM\}\/usage\/export`, query, 'platform'\)/,
  )
  assert.match(service, /responseType: 'blob'/)
})

test('usage types carry read-only filters and no client-supplied cost fields', () => {
  assert.match(types, /export interface ConnectUsageQuery \{[\s\S]*period\?: ConnectUsagePeriod/)
  assert.match(types, /export interface ConnectUsageSummary \{[\s\S]*cost_is_estimate: boolean/)
  assert.doesNotMatch(
    types.slice(types.indexOf('export interface ConnectUsageQuery'), types.indexOf('export interface ConnectUsageBreakdown')),
    /estimated_cost|quantity\s*\?:\s*number\s*\/\/|cost_kind/,
  )
})

test('usage component never calls the API directly or computes a policy', () => {
  assert.doesNotMatch(component, /api\.(get|post|patch|put|delete)/)
  assert.doesNotMatch(component, /\bPATCH\b|updateMerchantConnectPolicy|updatePlatformConnectLaunchPolicy/)
  assert.match(component, /fetchTenantConnectUsage\(buildQuery\(\)\)/)
  assert.match(component, /fetchPlatformConnectUsage\(buildQuery\(\)\)/)
  assert.match(component, /exportTenantConnectUsage\(buildQuery\(\)\)/)
  assert.match(component, /exportPlatformConnectUsage\(buildQuery\(\)\)/)
  assert.match(component, /if \(isPlatform\.value\)[\s\S]*query\.tenant_id = tenant/)
})

test('usage routes sit before the dynamic provider routes with the right guards', () => {
  assert.match(
    router,
    /path: 'connect\/usage',[\s\S]*name: 'connect\.usage',[\s\S]*ConnectUsagePage\.vue[\s\S]*permission: 'integrations\.view'/,
  )
  assert.match(
    router,
    /path: 'platform\/connect\/usage',[\s\S]*name: 'platform\.connect\.usage',[\s\S]*PlatformConnectUsagePage\.vue[\s\S]*permission: 'integrations_admin\.view'/,
  )

  assert.ok(
    router.indexOf("name: 'connect.usage'") < router.indexOf("name: 'connect.providers.show'"),
    'the merchant usage route must precede the dynamic provider route',
  )
  assert.ok(
    router.indexOf("name: 'platform.connect.usage'") < router.indexOf("name: 'platform.connect.detail'"),
    'the platform usage route must precede the dynamic provider route',
  )

  assert.match(tenantPage, /<ConnectUsageReport mode="tenant" \/>/)
  assert.match(platformPage, /<ConnectUsageReport mode="platform" \/>/)
})

test('usage navigation entries use existing permissions and localized labels', () => {
  assert.match(
    navigation,
    /key: 'connect-usage',[\s\S]*labelKey: 'nav\.connectUsage',[\s\S]*to: '\/connect\/usage'[\s\S]*permission: 'integrations\.view'/,
  )
  assert.match(
    navigation,
    /key: 'platform-connect-usage',[\s\S]*labelKey: 'nav\.platformConnectUsage',[\s\S]*to: '\/platform\/connect\/usage'[\s\S]*permission: 'integrations_admin\.view'/,
  )
})

test('usage messages exist in English and Arabic', () => {
  const keys = Object.keys(en).filter(
    (key) => key.startsWith('connect.usage.') || key === 'nav.connectUsage' || key === 'nav.platformConnectUsage',
  )

  assert.equal(new Set(keys).size, keys.length, 'usage message keys are unique')
  assert.ok(keys.length > 40, 'the usage surface has translated labels, notices and empty states')
  assert.ok('connect.platformUsage.title' in en)
  assert.ok('connect.platformUsage.title' in ar)

  for (const key of [...keys, 'connect.platformUsage.title', 'connect.platformUsage.subtitle']) {
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})
