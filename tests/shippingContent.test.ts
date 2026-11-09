import assert from 'node:assert/strict'
import test from 'node:test'
import {
  arabicShippingCopy,
  buildShippingTranslations,
  hasArabicShippingCopy,
} from '../src/utils/shippingContent.ts'

/**
 * The merchant half of the bilingual shipping contract.
 *
 * A zone is still one price rule. The editor may load English and Arabic copy
 * side by side, save one language without sending the other, and clear a field
 * deliberately — without the form ever inventing a second zone or losing the
 * translation it did not display.
 */

test('Arabic copy is read from the translations document before the aliases', () => {
  const copy = arabicShippingCopy({
    name_ar: 'اسم قديم',
    method_name_ar: 'طريقة قديمة',
    translations: {
      ar: {
        name: 'توصيل القاهرة',
        method_name: 'التوصيل العادي',
        delivery_instructions: 'اتصل عند الوصول.',
      },
    },
  })

  assert.equal(copy.name, 'توصيل القاهرة')
  assert.equal(copy.method_name, 'التوصيل العادي')
  assert.equal(copy.delivery_instructions, 'اتصل عند الوصول.')
  assert.equal(copy.description, null)
  assert.equal(hasArabicShippingCopy({ translations: { ar: { terms: 'شروط' } } }), true)
})

test('an English-only zone reports that Arabic is missing', () => {
  assert.equal(hasArabicShippingCopy({ name: 'Cairo delivery' }), false)
  assert.equal(hasArabicShippingCopy({ translations: { ar: { name: '   ' } } }), false)
})

test('blank Arabic fields are sent as explicit nulls so they can be cleared', () => {
  const translations = buildShippingTranslations({
    name: 'توصيل القاهرة',
    description: '   ',
    method_name: null,
    method_description: 'يتم التسليم خلال يومي عمل.',
  })

  assert.deepEqual(translations, {
    ar: {
      name: 'توصيل القاهرة',
      description: null,
      method_name: null,
      method_description: 'يتم التسليم خلال يومي عمل.',
      delivery_instructions: null,
      terms: null,
    },
  })
})

test('switching language never mutates the source copy', () => {
  const zone = {
    name: 'Cairo delivery',
    translations: { ar: { name: 'توصيل القاهرة' } },
  }
  const arabic = arabicShippingCopy(zone)

  assert.equal(arabic.name, 'توصيل القاهرة')
  assert.equal(zone.name, 'Cairo delivery')
  assert.equal(zone.translations.ar.name, 'توصيل القاهرة')
})
