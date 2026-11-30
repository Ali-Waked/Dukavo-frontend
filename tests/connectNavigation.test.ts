import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/**
 * The merchant Connect pages existed but were unreachable: the marketplace
 * linked to bare paths the router never declared. These guards keep the named
 * destinations, their tenant guard and their localized titles in step with the
 * component links that use them.
 */
const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')
const router = source('../src/router/index.ts')

const connectRoutes = [
  {
    name: 'connect.guides',
    path: 'connect/guides',
    page: 'ConnectGuidesPage.vue',
    titleKey: 'connect.guides.title',
  },
  {
    name: 'connect.health',
    path: 'connect/health',
    page: 'ConnectHealthPage.vue',
    titleKey: 'connect.health.title',
  },
  {
    name: 'connect.connections',
    path: 'connect/connections',
    page: 'ConnectConnectionsPage.vue',
    titleKey: 'connect.connectionsTitle',
  },
  {
    name: 'connect.providers.show',
    path: 'connect/providers/:provider',
    page: 'ConnectProviderPage.vue',
    titleKey: 'pageTitle.connectProvider',
  },
] as const

function routeBlock(name: string): string {
  const at = router.indexOf(`name: '${name}'`)
  assert.notEqual(at, -1, `${name} is missing from the router`)
  return router.slice(router.lastIndexOf('{', at), router.indexOf('\n        },', at))
}

const resolver = createRouter({
  history: createMemoryHistory(),
  routes: connectRoutes.map(({ name, path }) => ({ path: `/${path}`, name, component: {} })),
})

test('Connect routes resolve by name, including the provider parameter', () => {
  for (const { name, path } of connectRoutes) {
    const target = path.includes(':provider') ? '/connect/providers/stripe' : `/${path}`
    const resolved = path.includes(':provider')
      ? resolver.resolve({ name, params: { provider: 'stripe' } })
      : resolver.resolve({ name })

    assert.equal(resolved.path, target, `${name} resolves to ${target}`)
  }

  const guide = resolver.resolve({
    name: 'connect.providers.show',
    params: { provider: 'stripe' },
    query: { tab: 'guide' },
  })
  assert.equal(guide.fullPath, '/connect/providers/stripe?tab=guide')
})

test('Connect routes keep the tenant permission and localized titles', () => {
  for (const { name, page, titleKey } of connectRoutes) {
    const block = routeBlock(name)

    assert.ok(block.includes("permission: 'integrations.view'"), `${name} needs the integrations guard`)
    assert.ok(block.includes(`titleKey: '${titleKey}'`), `${name} has a page title`)
    assert.ok(block.includes(`import('@/pages/connect/${page}')`), `${name} loads ${page}`)
    assert.ok(titleKey in en, `missing English message for ${titleKey}`)
    assert.ok(titleKey in ar, `missing Arabic message for ${titleKey}`)
    assert.ok((ar as Record<string, string>)[titleKey]?.trim(), `empty Arabic message for ${titleKey}`)
  }

  for (const name of ['connect.guides', 'connect.health', 'connect.connections']) {
    assert.ok(
      routeBlock(name).includes("breadcrumbKey: 'connect.title'"),
      `${name} breadcrumbs back to the marketplace`,
    )
  }
})

test('Connect links use named destinations instead of hardcoded paths', () => {
  const marketplace = source('../src/pages/connect/ConnectMarketplacePage.vue')
  const links: Record<string, number> = {
    'connect.guides': 1,
    'connect.health': 2,
    'connect.connections': 1,
  }
  for (const [name, count] of Object.entries(links)) {
    const named = `:to="{ name: '${name}' }"`
    assert.equal(marketplace.split(named).length - 1, count, `${name} link count`)
  }

  const card = source('../src/components/connect/ConnectProviderCard.vue')
  const health = source('../src/pages/connect/ConnectHealthPage.vue')
  const providerLink = "{ name: 'connect.providers.show', params: { provider: provider.key } }"
  assert.ok(card.includes(`:to="${providerLink}"`))
  assert.ok(health.includes(`:to="${providerLink}"`))

  const guides = source('../src/pages/connect/ConnectGuidesPage.vue')
  assert.ok(
    guides.includes(
      ":to=\"{ name: 'connect.providers.show', params: { provider: provider.key }, query: { tab: 'guide' } }\"",
    ),
  )

  const platformCatalogue = source('../src/pages/platform/connect/PlatformConnectPage.vue')
  assert.ok(
    platformCatalogue.includes(
      ":to=\"{ name: 'platform.connect.detail', params: { provider: provider.key } }\"",
    ),
  )
  const platformDetail = source('../src/pages/platform/connect/PlatformConnectDetailPage.vue')
  assert.ok(
    platformDetail.includes(
      ":to=\"{ name: 'connect.providers.show', params: { provider: detail.key } }\"",
    ),
  )

  for (const [path, text] of [
    ['marketplace', marketplace],
    ['provider card', card],
    ['health', health],
    ['guides', guides],
    ['platform catalogue', platformCatalogue],
    ['platform detail', platformDetail],
  ] as const) {
    assert.doesNotMatch(
      text,
      /connect\/(?:guides|health|connections)|\/connect\/\$\{|\/platform\/connect\/\$\{/,
      `${path} still carries a hardcoded Connect path`,
    )
  }

  assert.ok(
    source('../src/components/ui/BaseButton.vue').includes('to?: RouteLocationRaw'),
    'the shared button accepts named route locations',
  )
})
