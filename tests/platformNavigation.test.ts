import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

const navigation = source('../src/constants/navigation.ts')
const router = source('../src/router/index.ts')

const platformBlock = navigation.slice(
  navigation.indexOf('export const PLATFORM_NAV_GROUPS'),
  navigation.indexOf('/** Sits outside the groups'),
)

const quotedValues = (text: string, key: string): string[] =>
  [...text.matchAll(new RegExp(`${key}: '([^']+)'`, 'g'))].map((match) => match[1]!)

/** Group labels are the four-space-indented declarations, not item labels. */
const groupLabels = (text: string): string[] =>
  [...text.matchAll(/^    labelKey: '([^']+)'/gm)].map((match) => match[1]!)

const navTargets = [...new Set(quotedValues(navigation, 'to'))]

test('platform navigation uses the requested section order and labels', () => {
  assert.deepEqual(groupLabels(platformBlock), [
    'nav.overview',
    'nav.platformManagementGroup',
    'nav.automationCommunication',
    'nav.paymentsIntegrations',
    'nav.artificialIntelligence',
    'nav.marketingAnalytics',
    'nav.marketingContent',
    'nav.leads',
    'nav.system',
  ])
})

test('Help Center is nested with its six real admin destinations', () => {
  const helpCenterStart = platformBlock.indexOf("key: 'help-center'")
  assert.notEqual(helpCenterStart, -1)

  const childrenStart = platformBlock.indexOf('children: [', helpCenterStart)
  assert.notEqual(childrenStart, -1)

  const childrenEnd = platformBlock.indexOf('\n        ],', childrenStart)
  assert.notEqual(childrenEnd, -1)
  const childrenBlock = platformBlock.slice(childrenStart, childrenEnd)
  assert.deepEqual(quotedValues(childrenBlock, 'to'), [
    '/help-center',
    '/help-center/categories',
    '/help-center/articles',
    '/help-center/tags',
    '/help-center/feedback',
    '/help-center/analytics',
  ])
})

test('every navigation target is non-empty and points at a declared route', () => {
  assert.ok(navTargets.length > 0)
  assert.ok(navTargets.every((target) => target.startsWith('/')))

  const routerPaths = new Set(quotedValues(router, 'path'))
  const missing = navTargets.filter((target) => !routerPaths.has(target.replace(/^\//, '')))

  assert.deepEqual(missing, [])
})

test('platform routes keep both integration surfaces and the distinct user settings route', () => {
  const platformTargets = quotedValues(platformBlock, 'to')

  assert.ok(platformTargets.includes('/platform/connect'))
  assert.ok(platformTargets.includes('/platform/integrations'))
  assert.ok(platformTargets.includes('/platform/settings'))
  assert.ok(platformTargets.includes('/settings') === false)
  assert.ok(navTargets.includes('/settings'))
})
