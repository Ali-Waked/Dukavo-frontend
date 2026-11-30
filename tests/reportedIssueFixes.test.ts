import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import type { User } from '../src/types/admin.ts'
import { countryMatches, normalizeCountryOption } from '../src/utils/countrySearch.ts'
import {
  availableStatusActions,
  canChangeStatus,
} from '../src/utils/platformUserStatus.ts'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

const source = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8')

const country = (overrides: Partial<User> = {}): User => ({
  id: 7,
  name: 'Platform Aide',
  email: 'aide@dukavo.test',
  status: 'active',
  ...overrides,
})

test('country search tolerates territories with no dialling code', () => {
  const antarctica = normalizeCountryOption({
    iso2: 'AQ',
    name: 'Antarctica',
    name_en: 'Antarctica',
    name_ar: 'أنتاركتيكا',
    native: 'Antarctica',
    dial_code: null,
    currency: '',
    currencies: [],
    flag: '🇦🇶',
    cities_count: 0,
  })

  assert.equal(antarctica.dial_code, '')
  assert.ok(countryMatches(antarctica, 'a'))
  assert.ok(countryMatches(antarctica, '9') === false)
  assert.ok(countryMatches(antarctica, 'AQ'))
})

test('country search supports one character, English and Arabic needles', () => {
  const uae = normalizeCountryOption({
    iso2: 'AE',
    name: 'United Arab Emirates',
    name_en: 'United Arab Emirates',
    name_ar: 'الإمارات',
    native: 'الإمارات العربية المتحدة',
    dial_code: '+971',
    currency: 'AED',
    currencies: ['AED'],
    flag: '🇦🇪',
    cities_count: 1,
  })

  assert.ok(countryMatches(uae, 'u'))
  assert.ok(countryMatches(uae, '+ 9 7 1'))
  assert.ok(countryMatches(uae, 'الإمارات'))
  assert.equal(countryMatches(uae, 'zzz'), false)
})

test('platform user status actions preserve the three backend states', () => {
  assert.deepEqual(
    availableStatusActions(country()).map((action) => action.target),
    ['suspended'],
  )
  assert.deepEqual(
    availableStatusActions(country({ status: 'suspended' })).map((action) => action.target),
    ['active'],
  )
  assert.deepEqual(
    availableStatusActions(country({ status: 'invited' })).map((action) => action.target),
    ['active'],
  )
})

test('only the Platform Owner can offer status changes and cannot self-deactivate', () => {
  assert.equal(canChangeStatus(country(), 7, true, true), false)
  assert.equal(canChangeStatus(country(), 99, true, true), true)
  assert.equal(canChangeStatus(country({ status: 'suspended' }), 7, true, true), true)
  assert.equal(canChangeStatus(country(), 99, false, true), false)
  assert.equal(canChangeStatus(country(), 99, true, false), false)
})

test('country selector debounces, guards stale responses and shows inline errors', () => {
  const component = source('../src/components/ui/CountrySelect.vue')
  const service = source('../src/services/profileService.ts')

  for (const token of [
    'useDebounce(query, 200)',
    'requestSerial',
    'searchError.value = t(\'profile.countrySearchFailed\')',
    'role="alert"',
    'role="status"',
    'normalizeCountryOption',
  ]) {
    assert.ok(component.includes(token), `${token} is missing from CountrySelect`)
  }
  assert.ok(service.includes("PATHS.countries, { q: query, limit })"))
})

test('platform status menu confirms destructive changes and never uses optimistic state', () => {
  const page = source('../src/pages/platform/PlatformUsersPage.vue')

  for (const token of [
    'openStatusMenu(user.id)',
    'requestStatusChange(user, action)',
    'confirmStatusChange',
    'statusUpdating',
    'await updatePlatformUser(target.id, { status: action.target })',
    'rows.value[index] = { ...rows.value[index], ...updated }',
    'canChangeStatus(user, actorId.value, canManage.value, isPlatformOwner.value)',
    'users.status.selfNotAllowed',
  ]) {
    assert.ok(page.includes(token), `${token} is missing from PlatformUsersPage`)
  }
})

test('workspace settings are a merchant-only facet in the UI and router', () => {
  const layout = source('../src/pages/settings/SettingsLayout.vue')
  const router = source('../src/router/index.ts')

  assert.ok(layout.includes('requiresMerchant: true'))
  assert.ok(layout.includes('!tab.requiresMerchant || !isPlatformUser.value'))
  assert.ok(router.includes("name: 'settings.workspace'"))
  assert.ok(router.includes('requiresMerchant: true'))
  assert.ok(router.includes('to.meta.requiresMerchant && auth.isPlatformUser'))
})

test('new status and country messages are translated in both locales', () => {
  const keys = [
    'profile.countrySearchFailed',
    'users.status.actions',
    'users.status.activate',
    'users.status.restore',
    'users.status.suspend',
    'users.status.activateBody',
    'users.status.suspendBody',
    'users.status.suspended',
    'users.status.selfNotAllowed',
  ]

  for (const key of keys) {
    assert.ok(key in en, `${key} missing from English`)
    assert.ok(key in ar, `${key} missing from Arabic`)
    assert.notEqual((ar as Record<string, string>)[key], '')
  }
})
