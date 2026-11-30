import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * The launch policy is authority on the server. These guards keep the Vue
 * surface pointed at the audited endpoints, behind owner permissions, and in
 * step across English and Arabic.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const service = source('../src/services/connectService.ts')
const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')
const page = source('../src/pages/platform/connect/PlatformConnectLaunchPolicyPage.vue')
const catalogue = source('../src/pages/platform/connect/PlatformConnectPage.vue')
const types = source('../src/types/connect.ts')

test('launch policy service calls only the audited platform endpoints', () => {
  assert.match(
    service,
    /previewPlatformConnectLaunchPolicy[\s\S]*api\.post<ConnectLaunchPolicyPreview>\(`\$\{PLATFORM\}\/launch-policy\/preview`, payload\)/,
  )
  assert.match(
    service,
    /updatePlatformConnectLaunchPolicy[\s\S]*api\.put<\{ launch_policy: ConnectLaunchPolicySnapshot \}>\(`\$\{PLATFORM\}\/launch-policy`, payload\)/,
  )
  assert.equal(service.includes('/tenant/connect/launch-policy'), false)
  assert.match(types, /export interface ConnectLaunchPolicyPayload/)
  assert.match(types, /launch_policy_history: ConnectLaunchPolicyHistoryRow\[\]/)
})

test('the launch policy route is platform-only and precedes the dynamic provider route', () => {
  const policyAt = router.indexOf("name: 'platform.connect.launch-policy'")
  const providerAt = router.indexOf("name: 'platform.connect.detail'")
  assert.notEqual(policyAt, -1)
  assert.notEqual(providerAt, -1)
  assert.ok(policyAt < providerAt, 'the literal launch-policy route must win over :provider')

  const block = router.slice(router.lastIndexOf('{', policyAt), router.indexOf('\n        },', policyAt))
  assert.ok(block.includes("requiresPlatform: true"))
  assert.ok(block.includes("permission: 'integrations_admin.view'"))
  assert.ok(block.includes("titleKey: 'connect.launchPolicy.title'"))
  assert.ok(block.includes("import('@/pages/platform/connect/PlatformConnectLaunchPolicyPage.vue')"))

  assert.ok(navigation.includes("key: 'platform-connect-launch-policy'"))
  assert.ok(navigation.includes("to: '/platform/connect/launch-policy'"))
  assert.ok(navigation.includes("permission: 'integrations_admin.view'"))
})

test('the launch policy page renders server decisions and gates writes by permission', () => {
  assert.ok(page.includes("can('integrations_admin.manage')"))
  assert.ok(page.includes('previewPlatformConnectLaunchPolicy(payload())'))
  assert.ok(page.includes('updatePlatformConnectLaunchPolicy(payload())'))
  assert.ok(page.includes('provider.launch_policy?.allowed'))
  assert.ok(page.includes('provider.supported_operations'))
  assert.ok(page.includes('snapshot.source_label'))
  assert.ok(page.includes('snapshot.last_updated_at'))
  assert.ok(page.includes('history.length'))
  assert.equal(page.includes('allowed_providers.includes('), false)
  assert.ok(catalogue.includes(":to=\"{ name: 'platform.connect.launch-policy' }\"")) 
})

test('launch policy copy is complete in both locales', () => {
  const keys = Object.keys(en).filter((key) => key.startsWith('connect.launchPolicy.'))
  assert.ok(keys.length > 30, 'expected the full launch policy catalogue')
  assert.ok('nav.platformConnectLaunchPolicy' in en)
  assert.ok('nav.platformConnectLaunchPolicy' in ar)

  for (const key of keys) {
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((en as Record<string, string>)[key]?.trim(), `empty English message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})
