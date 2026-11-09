import type { ShippingZone, ShippingZoneCopy } from '@/types/storefront'

/**
 * Bilingual shipping copy helpers.
 *
 * A shipping zone is one price rule, not one record per language. The merchant
 * editor therefore loads both language columns into the same form and saves
 * them together. These helpers keep the translation shape in one place so the
 * form cannot accidentally drop a field it does not know about.
 */

export const SHIPPING_COPY_FIELDS = [
  'name',
  'description',
  'method_name',
  'method_description',
  'delivery_instructions',
  'terms',
] as const

export type ShippingCopyField = (typeof SHIPPING_COPY_FIELDS)[number]

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? ''
  return trimmed === '' ? null : trimmed
}

/** The Arabic copy actually stored on a merchant payload. */
export function arabicShippingCopy(zone: Partial<ShippingZoneCopy> & Partial<ShippingZone>): ShippingZoneCopy {
  const stored = zone.translations?.ar ?? {}

  return {
    name: clean(stored.name ?? zone.name_ar),
    description: clean(stored.description ?? zone.description_ar),
    method_name: clean(stored.method_name ?? zone.method_name_ar),
    method_description: clean(stored.method_description ?? zone.method_description_ar),
    delivery_instructions: clean(stored.delivery_instructions ?? zone.delivery_instructions_ar),
    terms: clean(stored.terms ?? zone.terms_ar),
  }
}

/** Whether a zone has any Arabic copy at all. */
export function hasArabicShippingCopy(zone: Partial<ShippingZone>): boolean {
  const copy = arabicShippingCopy(zone)
  return SHIPPING_COPY_FIELDS.some((field) => copy[field] != null)
}

/**
 * The `translations` payload for a form.
 *
 * Every Arabic field is sent, including explicit nulls, so clearing a field in
 * the editor really clears it. The server merges these fields into the stored
 * document instead of replacing it, so an unrelated language or field survives.
 */
export function buildShippingTranslations(arabic: ShippingZoneCopy): Record<string, ShippingZoneCopy> {
  const copy: ShippingZoneCopy = {}

  for (const field of SHIPPING_COPY_FIELDS) {
    copy[field] = clean(arabic[field])
  }

  return { ar: copy }
}
