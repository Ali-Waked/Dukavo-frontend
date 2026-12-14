import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const navigation = source('../src/constants/navigation.ts')
const router = source('../src/router/index.ts')
const service = source('../src/services/aiControlService.ts')
const page = source('../src/pages/settings/AiControlPage.vue')
const sidebar = source('../src/components/layout/SidebarBody.vue')

const tenantBlock = navigation.slice(
  navigation.indexOf('export const TENANT_NAV_GROUPS'),
  navigation.indexOf('/**\n * Dukavo\'s own administration.'),
)

const groupLabels = (text: string): string[] =>
  [...text.matchAll(/^    labelKey: '([^']+)'/gm)].map((match) => match[1]!)

test('merchant navigation uses the requested ten intent groups in order', () => {
  assert.deepEqual(groupLabels(tenantBlock), [
    'nav.overview',
    'nav.sales',
    'nav.catalog',
    'nav.customers',
    'nav.channels',
    'nav.aiAutomation',
    'nav.storefrontGroup',
    'nav.analytics',
    'nav.financeGroup',
    'nav.settingsTeam',
  ])
})

test('the Control Center keeps its route, permission and both entry points', () => {
  const routeStart = router.indexOf("path: 'settings/ai-control'")
  const routeBlock = router.slice(routeStart, routeStart + 400)
  assert.match(routeBlock, /name: 'settings\.ai-control'/)
  assert.match(routeBlock, /permission: 'ai_settings\.view'/)
  assert.match(router, /path: 'settings'/)
  assert.ok(tenantBlock.includes("to: '/settings/ai-control'"))
  assert.ok(source('../src/pages/settings/SettingsLayout.vue').includes("name: 'settings.ai-control'"))
})

test('groups collapse, auto-expand on the active route and tooltips remain in the rail', () => {
  assert.ok(sidebar.includes('expandedGroups'))
  assert.ok(sidebar.includes('isNavBranchActive(item, route.path)'))
  assert.ok(sidebar.includes(':aria-expanded="!!expandedGroups[group.key]"'))
  assert.ok(sidebar.includes("'is-open': collapsed || expandedGroups[group.key]"))
  assert.ok(sidebar.includes('nav-tooltip'))
  assert.ok(sidebar.includes("emit('logout')"))
})

test('the service speaks only to the store-scoped control endpoints', () => {
  assert.ok(service.includes('`/tenant/stores/${storeId}/ai-control`'))
  assert.ok(service.includes('api.patch<AiControlStatus>'))
  assert.ok(service.includes("scope === 'tenant' ? { scope: 'tenant' } : {}"))
  assert.ok(service.includes('`${base(storeId)}/approvals`'))
  assert.ok(!service.includes('/ai/settings'))
})

test('the editor renders real controls and no local policy engine', () => {
  for (const token of [
    'working_hours_policy',
    'outside_hours_policy',
    'closed_day_policy',
    'form.capabilities[capability.key]',
    'form.schedule.days[day].enabled',
    'form.schedule.exceptions',
    'approval_preferences.actions',
    'updateAiControl(',
    'fetchAiControl(',
  ]) {
    assert.ok(page.includes(token), `${token} is missing from the Control Center`)
  }
  assert.ok(!page.includes('<select'))
})

test('new navigation and control-center messages exist in both locales', () => {
  const keys = [
    'nav.aiAutomation',
    'nav.aiControlCenter',
    'pageTitle.aiControlCenter',
    'aiControl.title',
    'aiControl.mode.approval_required.description',
    'aiControl.capability.order_creation.description',
    'aiControl.window.communication_only',
    'aiControl.summary.orders_need_approval',
    'aiControl.decision.human_handoff',
    'aiControl.reason.overnight_working_hours',
    'aiControl.validation.time',
  ]

  for (const key of keys) {
    assert.ok(key in en, `${key} missing from English`)
    assert.ok(key in ar, `${key} missing from Arabic`)
    assert.notEqual((ar as Record<string, string>)[key], '')
  }
})
