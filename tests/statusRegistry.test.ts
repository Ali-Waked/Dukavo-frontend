import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/*
 * The registry imports Vue components, so it is read as text here (node cannot
 * resolve `@/`). Each row has the shape
 *   value: { tone: 'x', icon: Name, key: 'status.group.value' },
 */
const source = readFileSync(new URL('../src/constants/statusRegistry.ts', import.meta.url), 'utf8')
const rows = [...source.matchAll(/^ {4}(\w+): \{ tone: '(\w+)', icon: (\w+), key: '([\w.]+)' \},$/gm)].map(
  ([, value, tone, icon, key]) => ({ value: value!, tone: tone!, icon: icon!, key: key! }),
)
const groups = [...source.matchAll(/^ {2}(\w+): \{$/gm)].map(([, group]) => group!)

const TONES = new Set(['neutral', 'brand', 'success', 'warning', 'danger', 'info', 'accent'])

test('the registry has rows for every group', () => {
  assert.ok(groups.length >= 67, `expected 65 backend groups + 2 frontend groups, got ${groups.length}`)
  assert.ok(rows.length >= 300)
})

test('every status key exists in English and Arabic', () => {
  const enKeys = en as Record<string, string>
  const arKeys = ar as Record<string, string>
  for (const row of rows) {
    assert.ok(enKeys[row.key], `missing en ${row.key}`)
    assert.ok(arKeys[row.key], `missing ar ${row.key}`)
    assert.ok(row.key.endsWith(`.${row.value}`), `key ${row.key} does not end with its value`)
  }
})

test('tones come only from the brand-compatible families', () => {
  for (const row of rows) {
    assert.ok(TONES.has(row.tone), `${row.key} uses tone ${row.tone}`)
  }
})

test('every icon used is imported from the shared icon module', () => {
  const imported = new Set(
    (source.match(/import \{\n([\s\S]*?)\n\} from '@\/components\/icons'/)?.[1] ?? '')
      .split(',')
      .map((name) => name.trim())
      .filter(Boolean),
  )
  for (const row of rows) {
    assert.ok(imported.has(row.icon), `${row.key} uses ${row.icon}, which is not imported`)
  }
})

const enumDir = new URL('../../backend/app/Enums/', import.meta.url)

test('every backend status enum case is in the registry', { skip: !existsSync(enumDir) }, () => {
  const known = new Set(rows.map((row) => row.key.split('.').slice(1).join('.')))
  const values = new Set(rows.map((row) => row.value))
  const files = readdirSync(enumDir).filter((name) => /(Status|State)\.php$/.test(name))
  assert.equal(files.length, 65, 'the registry documents 65 backend status enums')
  for (const file of files) {
    const php = readFileSync(new URL(file, enumDir), 'utf8')
    for (const [, value] of php.matchAll(/case \w+ = '([a-z_]+)'/g)) {
      assert.ok(values.has(value!), `${file}: '${value}' has no registry row`)
    }
  }
  assert.ok(known.size > 0)
})
