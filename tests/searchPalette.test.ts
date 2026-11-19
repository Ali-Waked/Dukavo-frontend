import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildSearchSections,
  buildSearchSectionsFor,
  clampActiveIndex,
  flattenSections,
  moveActiveIndex,
} from '../src/lib/searchPalette.ts'
import type { SearchGroup, SearchHit } from '../src/types/search.ts'

function hit(overrides: Partial<SearchHit> = {}): SearchHit {
  return {
    id: 'product:1',
    type: 'product',
    title: 'Wireless Headphones',
    url: '/products/wireless-headphones',
    icon: 'package',
    ...overrides,
  }
}

function group(overrides: Partial<SearchGroup> = {}): SearchGroup {
  return {
    key: 'products',
    label: 'Products',
    total: 1,
    results: [hit()],
    ...overrides,
  }
}

test('groups become labelled sections in server order', () => {
  const sections = buildSearchSections([
    group(),
    group({
      key: 'orders',
      label: 'Orders',
      results: [hit({ id: 'order:1', type: 'order', title: 'ORD-1001', url: '/orders/1' })],
    }),
  ])

  assert.deepEqual(
    sections.map((section) => section.key),
    ['products', 'orders'],
  )
  assert.equal(sections[1].items[0].groupLabel, 'Orders')
})

test('a hit without a real url is never selectable', () => {
  const sections = buildSearchSections([
    group({ results: [hit(), hit({ id: 'product:2', url: undefined, title: 'No destination' })] }),
  ])

  assert.equal(sections[0].items.length, 1)
  assert.equal(sections[0].items[0].id, 'product:1')
})

test('an empty query shows commands and a real query shows ranked groups', () => {
  const commands: SearchHit[] = [
    {
      id: 'command:tenant:orders',
      type: 'command',
      title: 'Orders',
      url: '/orders',
      icon: 'shopping-bag',
      badge: 'manage',
    },
  ]

  const blank = buildSearchSectionsFor([group()], commands, '   ', 'Quick actions')

  assert.equal(blank.length, 1)
  assert.equal(blank[0].label, 'Quick actions')
  assert.equal(blank[0].items[0].id, 'command:tenant:orders')

  const searched = buildSearchSectionsFor([group()], commands, 'headphones', 'Quick actions')

  assert.equal(searched[0].key, 'products')
  assert.equal(searched[0].items[0].title, 'Wireless Headphones')
})

test('flattening keeps the visual section order for keyboard movement', () => {
  const items = flattenSections([
    {
      key: 'commands',
      label: 'Commands',
      items: [
        {
          id: 'command:1',
          group: 'commands',
          groupLabel: 'Commands',
          title: 'Products',
          url: '/products',
          type: 'command',
        },
      ],
    },
    {
      key: 'products',
      label: 'Products',
      items: [
        {
          id: 'product:1',
          group: 'products',
          groupLabel: 'Products',
          title: 'Headphones',
          url: '/products/headphones',
          type: 'product',
        },
      ],
    },
  ])

  assert.deepEqual(items.map((item) => item.id), ['command:1', 'product:1'])
})

test('arrow movement wraps in both directions and empties to -1', () => {
  assert.equal(moveActiveIndex(-1, 1, 3), 0)
  assert.equal(moveActiveIndex(-1, -1, 3), 2)
  assert.equal(moveActiveIndex(2, 1, 3), 0)
  assert.equal(moveActiveIndex(0, -1, 3), 2)
  assert.equal(moveActiveIndex(0, 1, 0), -1)
})

test('a shorter result list clamps the previous active row', () => {
  assert.equal(clampActiveIndex(4, 2), 1)
  assert.equal(clampActiveIndex(-1, 0), -1)
  assert.equal(clampActiveIndex(-1, 2), 0)
})
