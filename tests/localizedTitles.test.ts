import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { en } from '../src/i18n/en.ts'
import { ar } from '../src/i18n/ar.ts'

const routerSource = readFileSync(new URL('../src/router/index.ts', import.meta.url), 'utf8')
const keyRefs = new Set<string>()
for (const match of routerSource.matchAll(/\b(?:titleKey|breadcrumbKey):\s*'([^']+)'/g)) {
  keyRefs.add(match[1] as string)
}

test('every route title key exists in both catalogues', () => {
  assert.ok(keyRefs.size > 100, 'expected the router to carry localized title keys')
  for (const key of keyRefs) {
    assert.ok(key in en, `missing English message for ${key}`)
    assert.ok(key in ar, `missing Arabic message for ${key}`)
    assert.ok((ar as Record<string, string>)[key]?.trim(), `empty Arabic message for ${key}`)
  }
})

test('the tenant switch failure message is localized', () => {
  assert.equal(typeof en['workspace.switchFailed'], 'string')
  assert.ok((ar as Record<string, string>)['workspace.switchFailed']?.trim())
})
