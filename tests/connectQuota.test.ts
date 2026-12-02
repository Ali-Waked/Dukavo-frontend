import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * Connect quotas are server-authoritative. These guards keep the Vue surface
 * on the documented endpoints, behind the existing integration permissions,
 * free of client-supplied caps and honest that cost limits use estimates.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const service = source('../src/services/connectService.ts')
const types = source('../src/types/connect.ts')
const report = source('../src/components/connect/ConnectQuotaReport.vue')
const settingsPage = source('../src/pages/platform/connect/PlatformConnectQuotaPage.vue')
const merchantPage = source('../src/pages/connect/ConnectQuotaPage.vue')
const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')

test('quota service calls only the documented read and settings endpoints', () => {
  assert.match(
    service,
    /fetchTenantConnectQuotas[\s\S]*api\.get<ConnectQuotaSnapshot>\(`\$\{TENANT\}\/quotas`, \{ \.\.\.query \}\)/,
  )
  assert.match(
    service,
    /fetchPlatformConnectQuotas[\s\S]*api\.get<ConnectQuotaSnapshot>\(`\$\{PLATFORM\}\/quotas`, \{ \.\.\.query \}\)/,
  )
  assert.match(
    service,
    /fetchPlatformConnectQuotaSettings[\s\S]*api\.get<ConnectQuotaSettingsResponse>\(`\$\{PLATFORM\}\/quota-settings`\)/,
  )
  assert.match(
    service,
    /updatePlatformConnectQuotaSettings[\s\S]*api\.put<ConnectQuotaSettingsResponse>\(`\$\{PLATFORM\}\/quota-settings`, payload\)/,
  )
  assert.doesNotMatch(service, /\$\{TENANT\}\/quota-settings|\$\{PLATFORM\}\/quotas\/\{/)
})

test('quota types carry server-computed caps and never accept client limits', () => {
  assert.match(types, /export interface ConnectQuotaCap \{[\s\S]*applicable: boolean/)
  assert.match(
    types,
    /export interface ConnectQuotaSnapshot \{[\s\S]*cost_is_estimate: boolean[\s\S]*caps: Record</,
  )
  assert.match(
    types,
    /export type ConnectQuotaSettingField =[\s\S]*default_per_store_daily_events/,
  )

  const tenantQuery = types.slice(
    types.indexOf('export interface ConnectQuotaQuery'),
    types.indexOf('export interface PlatformConnectQuotaQuery'),
  )
  assert.doesNotMatch(tenantQuery, /tenant_id|user_id|limit|estimated_cost/)

  const payload = types.slice(
    types.indexOf('export interface ConnectQuotaSettingsPayload'),
    types.indexOf('/* ------------------------------------------------------------------ writes */'),
  )
  assert.doesNotMatch(payload, /tenant_id|store_id|user_id|estimated_cost|pricing_version/)
})

test('quota report never calls the API directly or sends a user scope', () => {
  assert.doesNotMatch(report, /api\.(get|post|patch|put|delete)/)
  assert.doesNotMatch(report, /updatePlatformConnectQuotaSettings|user_id|quotaReservationKey/)
  assert.match(report, /fetchTenantConnectQuotas\(tenantQuery\(\)\)/)
  assert.match(report, /fetchPlatformConnectQuotas\(platformQuery\(\)\)/)
  assert.match(report, /tenant_id: optionalId\(tenantId\.value\)/)
  assert.match(merchantPage, /<ConnectQuotaReport mode="tenant" \/>/)
})

test('platform quota page gates writes and uses the server setting rows', () => {
  assert.doesNotMatch(settingsPage, /api\.(get|post|patch|put|delete)/)
  assert.match(settingsPage, /fetchPlatformConnectQuotaSettings\(\)/)
  assert.match(settingsPage, /updatePlatformConnectQuotaSettings\(payload\(\)\)/)
  assert.match(settingsPage, /canManage = computed\(\(\) => can\('integrations_admin\.manage'\)\)/)
  assert.match(settingsPage, /v-if="canManage"/)
  assert.match(settingsPage, /localized\(setting\.label, setting\.label_ar, arabic\.value\)/)
  assert.match(settingsPage, /<ConnectQuotaReport mode="platform" \/>/)
})

test('quota routes sit before the dynamic provider routes with the right guards', () => {
  assert.match(
    router,
    /path: 'connect\/quotas',[\s\S]*name: 'connect\.quotas',[\s\S]*ConnectQuotaPage\.vue[\s\S]*permission: 'integrations\.view'/,
  )
  assert.match(
    router,
    /path: 'platform\/connect\/quotas',[\s\S]*name: 'platform\.connect\.quotas',[\s\S]*PlatformConnectQuotaPage\.vue[\s\S]*permission: 'integrations_admin\.view'/,
  )

  assert.ok(
    router.indexOf("name: 'connect.quotas'") < router.indexOf("name: 'connect.providers.show'"),
    'the merchant quota route must precede the dynamic provider route',
  )
  assert.ok(
    router.indexOf("name: 'platform.connect.quotas'") < router.indexOf("name: 'platform.connect.detail'"),
    'the platform quota route must precede the dynamic provider route',
  )
})

test('quota navigation entries use existing permissions and localized labels', () => {
  assert.match(
    navigation,
    /key: 'connect-quota',[\s\S]*labelKey: 'nav\.connectQuota',[\s\S]*to: '\/connect\/quotas'[\s\S]*permission: 'integrations\.view'/,
  )
  assert.match(
    navigation,
    /key: 'platform-connect-quota',[\s\S]*labelKey: 'nav\.platformConnectQuota',[\s\S]*to: '\/platform\/connect\/quotas'[\s\S]*permission: 'integrations_admin\.view'/,
  )
})

test('quota messages exist in English and Arabic', () => {
  const extra = [
    'connect.platformQuota.title',
    'connect.platformQuota.subtitle',
  ]
  const keys = [
    ...Object.keys(en).filter((key) => key.startsWith('connect.quota.')),
    ...extra,
    'nav.connectQuota',
    'nav.platformConnectQuota',
  ]

  assert.equal(new Set(keys).size, keys.length, 'quota message keys are unique')
  assert.ok(keys.length > 40, 'the quota surface has translated caps, settings and notices')

  for (const key of keys) {
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})
