import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

/**
 * Guardrails for the unauthenticated surface.
 *
 * These tests read the shipped translation catalogues rather than rendering the
 * SPA, so a future copy edit that reintroduces a stale promise fails the build.
 */

const root = new URL('../', import.meta.url)
const en = readFileSync(fileURLToPath(new URL('src/i18n/en.ts', root)), 'utf8')
const ar = readFileSync(fileURLToPath(new URL('src/i18n/ar.ts', root)), 'utf8')
const seo = readFileSync(fileURLToPath(new URL('src/composables/useSeo.ts', root)), 'utf8')
const router = readFileSync(fileURLToPath(new URL('src/router/index.ts', root)), 'utf8')

function keys(source: string): Set<string> {
  return new Set(
    [...source.matchAll(/^\s*'(marketing|pricing|shop|download|registrationStatus)\.[^']+':/gm)].map(
      (match) => match[0].trim().replace(/:$/, ''),
    ),
  )
}

test('English and Arabic ship the same public message keys', () => {
  const englishKeys = keys(en)
  const arabicKeys = keys(ar)

  assert.ok(englishKeys.size > 100, `expected a populated English catalogue, got ${englishKeys.size}`)
  assert.deepEqual([...arabicKeys].sort(), [...englishKeys].sort())
})

test('public copy does not promise invite-only access or guaranteed delivery', () => {
  for (const [language, source] of [
    ['English', en],
    ['Arabic', ar],
  ] as const) {
    assert.doesNotMatch(
      source,
      /\binvite[- ]only\s+(?:access|registration|sign[- ]?up|entry)\b/i,
      `${language} still claims invite-only access`,
    )
    assert.doesNotMatch(source, new RegExp('wait' + 'list', 'i'), `${language} still advertises a closed-access queue`)
    assert.doesNotMatch(source, /from message to delivered order/i, `${language} still promises delivery`)
  }
})

test('SEO advertises reachable language alternates and a valid Arabic locale', () => {
  assert.match(seo, /defaultAlternates/)
  assert.match(seo, /\?locale=\$\{code\}/)
  assert.doesNotMatch(seo, /ar_AR/)
})

test('transactional and account routes are excluded from indexing', () => {
  for (const marker of ['noindex: true', "layout: 'auth', noindex: true", 'shop.cart.title']) {
    assert.match(router, new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
  }
})
