import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const srcRoot = new URL('../src/', import.meta.url).pathname

function vueFiles(directory: string): string[] {
  const files: string[] = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue
    const path = join(directory, entry.name)
    if (entry.isDirectory()) files.push(...vueFiles(path))
    else if (entry.name.endsWith('.vue')) files.push(path)
  }
  return files
}

const files = vueFiles(srcRoot)
const read = (path: string) => readFileSync(path, 'utf8')

/** Comment mentions and documentation prose are not rendered controls. */
const executableNativeSelect = (text: string) =>
  text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*\*.*$/gm, '')
    .match(/<select(?:\s|>)/g)

test('no native select control remains in a Vue template', () => {
  const offenders = files
    .map((path) => ({ path, matches: executableNativeSelect(read(path)) }))
    .filter(({ matches }) => matches?.length)

  assert.deepEqual(offenders, [])
})

test('every migrated surface uses the shared BaseSelect component', () => {
  const baseSelectFiles = files.filter((path) => read(path).includes('<BaseSelect'))
  const usageCount = files.reduce(
    (count, path) => count + (read(path).match(/<BaseSelect/g)?.length ?? 0),
    0,
  )
  const expected = [
    'src/components/layout/SidebarBody.vue',
    'src/pages/data/DataExportsPanel.vue',
    'src/pages/data/DataImportsPage.vue',
    'src/pages/platform/settings/PlatformSettingsLayout.vue',
  ]

  for (const relative of expected) {
    assert.ok(baseSelectFiles.some((path) => path.endsWith(relative)), `${relative} is missing BaseSelect`)
  }
  assert.ok(usageCount >= 180, `expected widespread BaseSelect adoption, got ${usageCount} usages`)
})

test('searchable select implementations stay independent of BaseSelect', () => {
  const searchable = [
    'src/components/ui/CountrySelect.vue',
    'src/components/ui/CurrencySelect.vue',
    'src/components/ui/TimezoneSelect.vue',
    'src/components/ui/CityCombobox.vue',
    'src/components/auth/SelectField.vue',
    'src/components/auth/PhoneInput.vue',
    'src/components/ui/StatusSelect.vue',
  ]

  for (const relative of searchable) {
    const path = files.find((candidate) => candidate.endsWith(relative))
    assert.ok(path, `${relative} is missing`)
    assert.ok(!read(path!).includes('BaseSelect'), `${relative} must remain a standalone control`)
  }
})

test('BaseSelect keeps the shared option contract and accessibility surface', () => {
  const component = read(join(srcRoot, 'components/ui/BaseSelect.vue'))
  const types = read(join(srcRoot, 'components/ui/selectTypes.ts'))

  assert.ok(types.includes('export interface SelectOption'))
  assert.ok(types.includes('export interface SelectOptionGroup'))
  for (const token of [
    'role="combobox"',
    'aria-expanded',
    'role="listbox"',
    'Teleport',
    'loading',
    'clearable',
    'groups',
    'placeholder',
    'hidden',
  ]) {
    assert.ok(component.includes(token), `BaseSelect is missing ${token}`)
  }
})
