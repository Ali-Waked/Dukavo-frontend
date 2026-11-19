import assert from 'node:assert/strict'
import test from 'node:test'
import {
  DEFAULT_LOCALE,
  LANGUAGES,
  isSupportedLocale,
} from '../src/i18n/languages.ts'

/**
 * The configuration every locale behaviour derives from.
 *
 * Direction is not hardcoded in components: the switcher, the `<html dir>`
 * write and the layout all read `dir` from this list. These tests pin the
 * mapping so a new language cannot silently render Arabic left-to-right.
 */

test('every shipped language declares its reading direction', () => {
  const directions = Object.fromEntries(
    LANGUAGES.map((language) => [language.code, language.dir]),
  )

  assert.equal(directions.ar, 'rtl')
  assert.equal(directions.en, 'ltr')
})

test('only configured languages pass the support guard', () => {
  for (const language of LANGUAGES) {
    assert.equal(isSupportedLocale(language.code), true)
  }

  assert.equal(isSupportedLocale('fr'), false)
  assert.equal(isSupportedLocale(null), false)
  assert.equal(isSupportedLocale(''), false)
})

test('the unsupported-language fallback is a shipped language', () => {
  assert.equal(isSupportedLocale(DEFAULT_LOCALE), true)
})
