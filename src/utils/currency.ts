import { computed, ref } from 'vue'
import { CURRENCY_DATA } from './currencyData'

/**
 * Client-side view of the currencies Dukavo supports.
 *
 * The server remains the authority: the currency endpoints decide what may be
 * selected and persisted, and the backend rejects anything outside its
 * catalogue. This mirror exists so formatting can stay synchronous — a price
 * cannot wait for a network round trip to learn whether it has two or three
 * decimal places — and so the selector still works while the options request
 * is in flight.
 *
 * Names and symbols are not invented here. `currencyData.ts` is generated from
 * ISO 4217 minor units and ICU/CLDR names, the same sources the backend uses.
 */

export type CurrencyLocale = 'en' | 'ar'

export interface CurrencyMeta {
  code: string
  /** Name in the requested language. */
  name: string
  nameEn: string
  nameAr: string
  /** Symbol in the requested language, falling back to the ISO code. */
  symbol: string
  symbolEn: string
  symbolAr: string
  decimals: number
}

export interface CurrencyOption extends CurrencyMeta {}

export const DEFAULT_CURRENCY = 'USD'

const SUPPORTED_CODES: readonly string[] = Object.freeze(Object.keys(CURRENCY_DATA).sort())

function normaliseLocale(locale?: string | null): CurrencyLocale {
  return (locale ?? '').trim().toLowerCase().startsWith('ar') ? 'ar' : 'en'
}

/**
 * The active workspace's base currency and the person's own display currency.
 *
 * They are deliberately separate refs. A workspace's currency describes what
 * its prices are stored in; a profile currency is a display preference for
 * personal surfaces. Keeping both here — rather than one shared value — is what
 * prevents a profile change from relabelling merchant prices.
 */
const workspace = ref(DEFAULT_CURRENCY)
const personal = ref(DEFAULT_CURRENCY)

export function isSupportedCurrency(code: string | null | undefined): boolean {
  const upper = (code ?? '').trim().toUpperCase()

  return upper !== '' && Object.hasOwn(CURRENCY_DATA, upper)
}

export function normaliseCurrency(code: string | null | undefined): string {
  const upper = (code ?? '').trim().toUpperCase()

  return upper && Object.hasOwn(CURRENCY_DATA, upper) ? upper : DEFAULT_CURRENCY
}

/** Called by the auth store whenever the active workspace changes. */
export function setActiveCurrency(code: string | null | undefined): void {
  workspace.value = normaliseCurrency(code)
}

/** Called by the auth store whenever the signed-in person's preference changes. */
export function setPreferredCurrency(code: string | null | undefined): void {
  personal.value = normaliseCurrency(code)
}

export function activeCurrency(): string {
  return workspace.value
}

export function preferredCurrency(): string {
  return personal.value
}

/** Reactive read for components that display the workspace code. */
export const activeCurrencyCode = computed(() => workspace.value)

/** Reactive read for personal surfaces. */
export const preferredCurrencyCode = computed(() => personal.value)

/**
 * Which currency a surface should format with.
 *
 * Merchant screens use the workspace currency (what the prices are stored in).
 * The profile and platform screens use the person's own display currency.
 */
export type CurrencyScope = 'workspace' | 'personal'

export function currencyForScope(scope: CurrencyScope): string {
  return scope === 'personal' ? personal.value : workspace.value
}

export function currencyMeta(code?: string | null, locale?: string | null): CurrencyMeta {
  const normalised = normaliseCurrency(code ?? workspace.value)
  const language = normaliseLocale(locale)
  const data = CURRENCY_DATA[normalised]!

  return {
    code: normalised,
    name: language === 'ar' ? data.nameAr : data.nameEn,
    nameEn: data.nameEn,
    nameAr: data.nameAr,
    symbol: (language === 'ar' ? data.symbolAr : data.symbol) || normalised,
    symbolEn: data.symbol || normalised,
    symbolAr: data.symbolAr || normalised,
    decimals: data.decimals,
  }
}

/**
 * Every selectable currency, sorted by its localized name.
 *
 * `codes` lets a caller restrict the list to what the server returned without
 * losing the synchronous metadata; omitted, the full ISO catalogue is used.
 */
export function currencyOptions(
  locale?: string | null,
  codes?: readonly string[],
): CurrencyMeta[] {
  const allowed = codes ? new Set(codes.map((code) => code.trim().toUpperCase())) : null

  return SUPPORTED_CODES.filter((code) => allowed === null || allowed.has(code))
    .map((code) => currencyMeta(code, locale))
    .sort((left, right) => left.name.localeCompare(right.name, normaliseLocale(locale)))
}

/**
 * Search text against a currency's code, both names and both symbols.
 *
 * Matching is case-insensitive and diacritic-insensitive enough for Arabic
 * search: users type "دينار" for KWD or "kw" for the code.
 */
export function currencyMatches(currency: CurrencyMeta, query: string): boolean {
  const needle = query.trim().toLowerCase()

  if (!needle) {
    return true
  }

  return [
    currency.code,
    currency.name,
    currency.nameEn,
    currency.nameAr,
    currency.symbol,
    currency.symbolEn,
    currency.symbolAr,
  ].some((value) => value.toLowerCase().includes(needle))
}

/** `$` for a symbol, falling back to the ISO code when none is configured. */
export function currencySymbol(code?: string | null, locale?: string | null): string {
  return currencyMeta(code, locale).symbol
}

/** The decimal places a currency can represent, e.g. 3 for KWD. */
export function currencyDecimals(code?: string | null): number {
  return currencyMeta(code).decimals
}
