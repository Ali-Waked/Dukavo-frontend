import assert from 'node:assert/strict'
import test from 'node:test'
import {
  GUEST_OWNER,
  localeOwnerToken,
  resolveAccountLocale,
} from '../src/lib/localeOwnership.ts'

/**
 * Language ownership across sign-in, sign-out and account switching.
 *
 * These are the rules that used to be missing: the locale was stored, but
 * nothing recorded *whose* choice it was, so every refresh or fresh account
 * could overwrite it with the profile default. `resolveAccountLocale` is the
 * pure decision used by the browser integration; no DOM or API is involved.
 */

const supported = ['en', 'ar']

function account(overrides = {}) {
  return {
    id: 7,
    locale: null,
    preferences_initialized_at: null,
    ...overrides,
  }
}

test('a guest choice carries into an account that has not chosen a language', () => {
  const result = resolveAccountLocale({
    account: account(),
    owner: GUEST_OWNER,
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('a first visitor with no stored owner keeps the detected language', () => {
  const result = resolveAccountLocale({
    account: account(),
    owner: null,
    currentLocale: 'ar',
    browserLocale: 'ar',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('the same account signing back in keeps its local choice', () => {
  const result = resolveAccountLocale({
    account: account(),
    owner: '7',
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('a different account without a preference never inherits the previous language', () => {
  const result = resolveAccountLocale({
    account: account({ id: 9 }),
    owner: '7',
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'en', owner: '9' })
})

test('a saved preference wins over the local choice and the device language', () => {
  const result = resolveAccountLocale({
    account: account({
      locale: 'ar',
      preferences_initialized_at: '2026-01-01T00:00:00Z',
    }),
    owner: GUEST_OWNER,
    currentLocale: 'en',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('an uninitialized schema value is not treated as a preference', () => {
  const result = resolveAccountLocale({
    account: account({ locale: 'en', preferences_initialized_at: null }),
    owner: '7',
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('an unsupported saved locale falls back to the local choice', () => {
  const result = resolveAccountLocale({
    account: account({
      locale: 'fr',
      preferences_initialized_at: '2026-01-01T00:00:00Z',
    }),
    owner: '7',
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.deepEqual(result, { locale: 'ar', owner: '7' })
})

test('signing out leaves the visible language alone and keeps ownership', () => {
  const result = resolveAccountLocale({
    account: null,
    owner: '7',
    currentLocale: 'ar',
    browserLocale: 'en',
    supported,
  })

  assert.equal(result, null)
})

test('owner tokens distinguish a guest from every account id', () => {
  assert.equal(localeOwnerToken(null), GUEST_OWNER)
  assert.equal(localeOwnerToken(7), '7')
  assert.notEqual(localeOwnerToken(7), localeOwnerToken(8))
})
