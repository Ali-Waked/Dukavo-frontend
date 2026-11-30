import type { CountryOption } from '@/types/profile'

/**
 * A catalogue row as it arrives from the server. A few territories have no
 * dialling code in the maintained source, so the field is nullable at the
 * boundary even though the selector's display contract always uses a string.
 */
export type SearchableCountry = Omit<CountryOption, 'dial_code'> & {
  dial_code: string | null | undefined
}

export function normalizeCountryOption(country: SearchableCountry): CountryOption {
  return { ...country, dial_code: country.dial_code ?? '' }
}

/**
 * One matcher for both local filtering and defensive checks on server results.
 * Search codes without spaces and names with the raw needle, so "+ 971" and
 * Arabic names both behave predictably.
 */
export function countryMatches(country: SearchableCountry, needle: string): boolean {
  if (needle.trim() === '') return true

  const value = needle.trim().toLowerCase()
  const compactValue = value.replace(/\s+/g, '')
  const dialCode = (country.dial_code ?? '').replace(/\s+/g, '')

  return (
    country.name.toLowerCase().includes(value) ||
    country.name_en.toLowerCase().includes(value) ||
    country.name_ar.includes(value) ||
    country.native.toLowerCase().includes(value) ||
    country.iso2.toLowerCase().includes(compactValue) ||
    dialCode.includes(compactValue)
  )
}
