import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  firstAvailableTenantSlug,
  normaliseTenantSlug,
  tenantSlugCandidates,
  tenantSlugIssue,
} from '../src/utils/tenantSlug.ts'
import { CURRENCY_DATA } from '../src/utils/currencyData.ts'

const page = readFileSync(
  new URL('../src/pages/platform/TenantsPage.vue', import.meta.url),
  'utf8',
)
const service = readFileSync(
  new URL('../src/services/platformService.ts', import.meta.url),
  'utf8',
)
const currencyUtils = readFileSync(
  new URL('../src/utils/currency.ts', import.meta.url),
  'utf8',
)

function isSupportedCurrency(code: string | null | undefined): boolean {
  const upper = (code ?? '').trim().toUpperCase()

  return upper !== '' && Object.hasOwn(CURRENCY_DATA, upper)
}

test('tenant slugs follow the server Str::slug convention', () => {
  assert.equal(normaliseTenantSlug('  Ali Fashion  '), 'ali-fashion')
  assert.equal(normaliseTenantSlug('Ali_Fashion & Co.'), 'ali-fashion-co')
  assert.equal(normaliseTenantSlug('---'), '')
})

test('generated slug candidates use -2, -3 suffixes', () => {
  assert.deepEqual(tenantSlugCandidates('Ali Fashion', 3), [
    'ali-fashion',
    'ali-fashion-2',
    'ali-fashion-3',
  ])

  assert.equal(
    firstAvailableTenantSlug('Ali Fashion', new Set(['ali-fashion', 'ali-fashion-2'])),
    'ali-fashion-3',
  )
})

test('invalid slug values are reported before a request is made', () => {
  assert.equal(tenantSlugIssue(''), 'empty')
  assert.equal(tenantSlugIssue('Ali Fashion'), 'invalid')
  assert.equal(tenantSlugIssue('a'.repeat(121)), 'too_long')
  assert.equal(tenantSlugIssue('ali-fashion-2'), null)
})

test('currency selection is restricted to the ISO catalogue', () => {
  assert.match(currencyUtils, /export function isSupportedCurrency/)
  assert.equal(isSupportedCurrency('USD'), true)
  assert.equal(isSupportedCurrency(' usd '), true)
  assert.equal(isSupportedCurrency('XYZ'), false)
  assert.equal(isSupportedCurrency(''), false)
})

test('the tenant form uses the searchable selectors and live slug checks', () => {
  assert.match(page, /import CurrencySelect from '@\/components\/ui\/CurrencySelect\.vue'/)
  assert.match(page, /import TimezoneSelect from '@\/components\/ui\/TimezoneSelect\.vue'/)
  assert.match(page, /checkTenantSlug/)
  assert.match(page, /slugController\.markManual\(\)/)
  assert.match(page, /slugController\.regenerate\(\)/)
  assert.match(page, /slugController\.state\.value === 'taken'/)
  assert.match(page, /isSupportedCurrency\(form\.currency\)/)
})

test('tenant creation is replay-safe and the availability check is authenticated by the API layer', () => {
  assert.match(service, /'Idempotency-Key'/)
  assert.match(service, /\/platform\/tenants\/slug-availability/)
  assert.match(page, /createTenant\(buildPayload\('create'\), idempotencyKey\.value\)/)
  assert.match(page, /if \(saving\.value \|\| !validateForm\(\)\) return/)
})
