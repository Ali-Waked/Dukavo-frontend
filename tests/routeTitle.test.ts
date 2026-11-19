import assert from 'node:assert/strict'
import test from 'node:test'
import {
  resolveBreadcrumbWith,
  resolveDocumentTitleWith,
  resolveRouteTitleWith,
} from '../src/lib/routeTitleCore.ts'

const catalogue: Record<string, string> = {
  'app.name': 'Dukavo',
  'orders.title': 'Orders',
  'pageTitle.orderDetail': 'Order {value}',
  'nav.dashboard': 'Dashboard',
}

const translate = (key: string, params?: Record<string, string | number>) =>
  (catalogue[key] ?? key).replace('{value}', String(params?.value ?? ''))

function route(overrides: Record<string, unknown> = {}) {
  return {
    path: '/orders',
    params: {},
    query: {},
    meta: {},
    name: 'orders.index',
    ...overrides,
  } as never
}

test('a section title is resolved from its message key', () => {
  assert.equal(resolveRouteTitleWith(route({ meta: { titleKey: 'orders.title' } }), translate), 'Orders')
})

test('a detail title interpolates the route param', () => {
  assert.equal(
    resolveRouteTitleWith(
      route({
        path: '/orders/42',
        params: { orderNumber: '42' },
        meta: { titleKey: 'pageTitle.orderDetail', titleParam: 'orderNumber' },
      }),
      translate,
    ),
    'Order 42',
  )
})

test('a detail breadcrumb points at the parent path with a localized label', () => {
  assert.deepEqual(
    resolveBreadcrumbWith(
      route({
        path: '/orders/42',
        params: { orderNumber: '42' },
        meta: { titleKey: 'pageTitle.orderDetail', breadcrumbKey: 'orders.title' },
      }),
      translate,
    ),
    { label: 'Orders', parentPath: '/orders' },
  )
})

test('section roots have no breadcrumb', () => {
  assert.equal(resolveBreadcrumbWith(route({ meta: { titleKey: 'orders.title' } }), translate), null)
})

test('the browser tab appends the brand once', () => {
  assert.equal(
    resolveDocumentTitleWith(route({ meta: { titleKey: 'orders.title' } }), translate),
    'Orders | Dukavo',
  )
  assert.equal(resolveDocumentTitleWith(route({ meta: { titleKey: 'app.name' } }), translate), 'Dukavo')
})
