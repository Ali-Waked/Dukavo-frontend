import assert from 'node:assert/strict'
import test from 'node:test'
import { portableQuery, resolveTenantSwitchRoute, tenantFallback } from '../src/lib/tenantNavigation.ts'

function route(overrides: Record<string, unknown> = {}) {
  return {
    path: '/orders',
    fullPath: '/orders?tab=open&order_id=42',
    query: { tab: 'open', order_id: '42' },
    params: {},
    meta: {},
    name: 'orders.index',
    ...overrides,
  } as never
}

function access(overrides: Record<string, unknown> = {}) {
  return {
    activeTenantId: 7,
    isPlatformMode: false,
    can: (permission: string) => permission === 'orders.view' || permission === 'dashboard.view',
    canFeature: () => true,
    homeDestination: { name: 'dashboard.index' },
    ...overrides,
  }
}

test('portable query drops entity ids and tokens', () => {
  const query = portableQuery({
    tab: 'open',
    q: 'jacket',
    page: '2',
    order_id: '42',
    token: 'secret',
  })
  assert.deepEqual(query, { tab: 'open', q: 'jacket', page: '2' })
})

test('a tenant list page survives a switch with only portable query', () => {
  const target = resolveTenantSwitchRoute(route({ meta: { permission: 'orders.view' } }), access()) as {
    path: string
    query: Record<string, unknown>
  }
  assert.equal(target.path, '/orders')
  assert.deepEqual(target.query, { tab: 'open' })
})

test('a tenant detail page never carries the previous tenant record id', () => {
  const target = resolveTenantSwitchRoute(
    route({
      path: '/orders/42',
      params: { orderNumber: '42' },
      meta: { permission: 'orders.view' },
    }),
    access(),
  )
  assert.deepEqual(target, { name: 'dashboard.index' })
})

test('a page the new tenant cannot open falls back to its own home', () => {
  const target = resolveTenantSwitchRoute(route({ meta: { permission: 'users.view' } }), access())
  assert.deepEqual(target, { name: 'dashboard.index' })
})

test('platform routes only survive while the account stays in platform mode', () => {
  const platformRoute = route({ path: '/platform/tenants', meta: { requiresPlatform: true } })

  assert.deepEqual(resolveTenantSwitchRoute(platformRoute, access({ isPlatformMode: true })), {
    path: '/platform/tenants',
    query: { tab: 'open' },
  })
  assert.deepEqual(resolveTenantSwitchRoute(platformRoute, access()), { name: 'dashboard.index' })
})

test('fallback prefers the dashboard and otherwise uses the real account home', () => {
  assert.deepEqual(tenantFallback(access()), { name: 'dashboard.index' })
  assert.deepEqual(
    tenantFallback(access({ can: () => false, homeDestination: { name: 'profile.index' } })),
    { name: 'profile.index' },
  )
})
