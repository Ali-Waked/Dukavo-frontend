import assert from 'node:assert/strict'
import test from 'node:test'
import { contentDirection, pickLocalized } from '../src/utils/localizedContent.ts'

/**
 * The client-side half of the bilingual content contract.
 *
 * An API record may carry both language columns at once — that is exactly what
 * the merchant editor receives so it can save one language without erasing the
 * other. These tests pin the display rule shared by categories, stores and
 * marketing content: the active language wins, and a blank or missing
 * translation falls back to the copy that exists rather than an empty label.
 */

test('the active language wins when both columns are present', () => {
  assert.equal(pickLocalized('Beverages', 'المشروبات', 'en'), 'Beverages')
  assert.equal(pickLocalized('Beverages', 'المشروبات', 'ar'), 'المشروبات')
})

test('switching language resolves the same record without losing either column', () => {
  const category = { name: 'Beverages', name_ar: 'المشروبات' }

  const english = pickLocalized(category.name, category.name_ar, 'en')
  const arabic = pickLocalized(category.name, category.name_ar, 'ar')

  assert.equal(english, 'Beverages')
  assert.equal(arabic, 'المشروبات')
  assert.equal(category.name, 'Beverages')
  assert.equal(category.name_ar, 'المشروبات')
})

test('a missing Arabic translation falls back to English instead of an empty label', () => {
  assert.equal(pickLocalized('Household', null, 'ar'), 'Household')
  assert.equal(pickLocalized('Household', undefined, 'ar'), 'Household')
  assert.equal(pickLocalized('Household', '   ', 'ar'), 'Household')
})

test('a missing English value falls back to the Arabic copy', () => {
  assert.equal(pickLocalized(null, 'مستلزمات المنزل', 'en'), 'مستلزمات المنزل')
  assert.equal(pickLocalized('', 'مستلزمات المنزل', 'en'), 'مستلزمات المنزل')
})

test('blank values are treated as missing in both directions', () => {
  assert.equal(pickLocalized('  ', '  ', 'en'), '')
  assert.equal(pickLocalized('  ', '  ', 'ar'), '')
})

test('content direction follows the language the copy was answered in', () => {
  assert.equal(contentDirection('ar', 'ltr'), 'rtl')
  assert.equal(contentDirection('en', 'rtl'), 'ltr')
  assert.equal(contentDirection(null, 'rtl'), 'rtl')
  assert.equal(contentDirection('fr', 'ltr'), 'ltr')
})
