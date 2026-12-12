import assert from 'node:assert/strict'
import test from 'node:test'
import {
  invalidateTenantCaches,
  registerTenantCacheInvalidator,
} from '../src/lib/tenantContext.ts'

test('a tenant switch clears every cache derived from the old context', () => {
  let notifications = 0
  let search = 0

  const stopNotifications = registerTenantCacheInvalidator(() => {
    notifications += 1
  })
  const stopSearch = registerTenantCacheInvalidator(() => {
    search += 1
  })

  try {
    invalidateTenantCaches()

    // Both stores must be told in the same pass: leaving one behind would mean
    // the new tenant sees the previous tenant's rows until a full reload.
    assert.equal(notifications, 1)
    assert.equal(search, 1)
  } finally {
    stopNotifications()
    stopSearch()
  }
})

test('an unregistered cache is not cleared after the owning screen unmounts', () => {
  let cleared = 0

  const stop = registerTenantCacheInvalidator(() => {
    cleared += 1
  })
  stop()

  invalidateTenantCaches()

  assert.equal(cleared, 0)
})

test('invalidation is safe with no registered caches', () => {
  assert.doesNotThrow(() => invalidateTenantCaches())
})
