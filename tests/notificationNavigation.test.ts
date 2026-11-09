import assert from 'node:assert/strict'
import test from 'node:test'
import { safeNotificationPath } from '../src/utils/notificationNavigation.ts'

// The helper only needs an origin; the rest of the browser is irrelevant.
;(globalThis as unknown as { window: { location: { origin: string } } }).window = {
  location: { origin: 'https://app.dukavo.test' },
}

test('an empty destination does not navigate', () => {
  assert.equal(safeNotificationPath(null), null)
  assert.equal(safeNotificationPath(''), null)
  assert.equal(safeNotificationPath('   '), null)
})

test('an in-app path is returned unchanged', () => {
  assert.equal(safeNotificationPath('/orders/42?tab=items#payment'), '/orders/42?tab=items#payment')
})

test('a same-origin absolute URL becomes an in-app path', () => {
  assert.equal(
    safeNotificationPath('https://app.dukavo.test/orders/42?tab=items'),
    '/orders/42?tab=items',
  )
})

test('external, protocol-relative and non-http destinations are refused', () => {
  assert.equal(safeNotificationPath('https://evil.example/orders/42'), null)
  assert.equal(safeNotificationPath('//evil.example/orders/42'), null)
  assert.equal(safeNotificationPath('javascript:alert(1)'), null)
  assert.equal(safeNotificationPath('not a url'), null)
})
