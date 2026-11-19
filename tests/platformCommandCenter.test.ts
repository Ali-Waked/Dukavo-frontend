import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en, type MessageKey } from '../src/i18n/en.ts'

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const router = source('../src/router/index.ts')
const navigation = source('../src/constants/navigation.ts')
const service = source('../src/services/platformService.ts')
const page = source('../src/pages/platform/PlatformCommandCenterPage.vue')

test('the command center has a dedicated platform-only route', () => {
  const routeBlock = router.slice(
    router.indexOf("path: 'overview'"),
    router.indexOf("path: 'platform'", router.indexOf("path: 'overview'")),
  )

  assert.ok(routeBlock.includes("name: 'platform.commandCenter'"))
  assert.ok(routeBlock.includes("import('@/pages/platform/PlatformCommandCenterPage.vue')"))
  assert.ok(routeBlock.includes('requiresPlatform: true'))
  assert.ok(routeBlock.includes("titleKey: 'platform.command.title'"))
})

test('platform navigation links the command center and keeps the classic overview', () => {
  assert.ok(navigation.includes("to: '/overview'"))
  assert.ok(navigation.includes("labelKey: 'nav.commandCenter'"))
  assert.ok(navigation.includes("to: '/platform'"))
})

test('the service calls the real command-center endpoint with both range modes', () => {
  assert.ok(service.includes("'/platform/dashboard/command-center'"))
  assert.ok(service.includes('export type PlatformCommandRangeKey'))
  for (const range of ['today', '7d', '30d', '90d', 'this_month', 'last_month', 'custom']) {
    assert.ok(service.includes(`'${range}'`), `missing range ${range}`)
  }
})

test('all nine sections are rendered independently', () => {
  for (const section of [
    'kpis',
    'growth',
    'health',
    'activity',
    'tenants',
    'ai',
    'integrations',
    'attention',
    'actions',
  ]) {
    assert.ok(page.includes(`sectionState('${section}')`), `missing section ${section}`)
  }
})

test('every literal command message is localized in both catalogues', () => {
  const literalKeys = new Set<string>()
  for (const match of page.matchAll(/\bt\('(platform\.command\.[^']+)'/g)) {
    literalKeys.add(match[1] as string)
  }
  for (const match of page.matchAll(/\bt\('(nav\.commandCenter)'/g)) {
    literalKeys.add(match[1] as string)
  }

  assert.ok(literalKeys.size > 50)

  for (const key of literalKeys) {
    assert.ok(key in en, `missing English message for ${key}`)
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})

test('dynamic command families resolve to real English keys', () => {
  const families = new Set<string>()
  for (const match of page.matchAll(/tDynamic\('(platform\.command\.[^']+)',/g)) {
    families.add(match[1] as string)
  }

  assert.deepEqual([...families].sort(), [
    'platform.command.ai.providerStateValue',
    'platform.command.audit',
    'platform.command.check',
    'platform.command.kpi',
    'platform.command.severity',
    'platform.command.status',
  ])

  for (const family of families) {
    assert.ok(
      Object.keys(en).some((key) => key.startsWith(`${family}.`)),
      `no messages for ${family}`,
    )
  }
  assert.ok('platform.command.kpi.tenants' in en)
  assert.ok('platform.command.check.database' in en)
  assert.ok('platform.command.status.unknown' in en)
})

test('the overview page does not hardcode product copy', () => {
  assert.ok(!page.includes('Platform Overview'))
  assert.ok(!page.includes('نظرة عامة على المنصة'))
  assert.ok(page.includes('t(\'platform.command.title\')'))
})

test('the command-center title key exists as a typed message', () => {
  const key: MessageKey = 'platform.command.title'
  assert.equal(en[key], 'Platform Overview')
  assert.equal(ar[key], 'نظرة عامة على المنصة')
})
