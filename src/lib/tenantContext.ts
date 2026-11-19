/**
 * Tenant-context cache invalidation bus.
 *
 * The auth store is the only writer of the active context. Every cached thing
 * that derives from it — notifications, search, AI status, per-page data —
 * registers a small reset function here instead of importing the auth store
 * back. The dependency stays one-way, and a switch has exactly one place that
 * decides what "start clean" means.
 */

type Invalidator = () => void

const invalidators = new Set<Invalidator>()

/** Register a cache reset. Returns an unsubscribe function. */
export function registerTenantCacheInvalidator(invalidate: Invalidator): () => void {
  invalidators.add(invalidate)

  return () => invalidators.delete(invalidate)
}

/** Drop everything that was derived from the context being left. */
export function invalidateTenantCaches(): void {
  for (const invalidate of invalidators) {
    invalidate()
  }
}
