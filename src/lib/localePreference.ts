import { detectBrowserLocale, currentLocale, setLocale } from '@/i18n'
import { LANGUAGES } from '@/i18n/languages'
import { localeOwnerToken, resolveAccountLocale, type AccountLocale } from '@/lib/localeOwnership'
import { updateProfile } from '@/services/profileService'
import type { Locale } from '@/types/enums'

/**
 * The one place where "which language am I reading" meets "which account am I".
 *
 * `@/i18n` owns the *rendering* side of the locale: the reactive value, the
 * `<html lang>`/`<html dir>` attributes, localStorage and cross-tab mirroring.
 * It deliberately knows nothing about authentication so it can run before
 * Pinia exists. This module adds the second half of the behaviour:
 *
 *  - an account with a saved preference always wins;
 *  - a visitor's choice survives signing into an account that has not chosen
 *    a language yet;
 *  - a *different* account never inherits the previous account's language.
 *
 * The last rule needs one extra fact that neither localStorage entry can
 * express on its own: who the stored locale belongs to. `dukavo.locale.owner`
 * records exactly that (`'guest'` or a user id). Comparing it with the account
 * being applied is what distinguishes "same person, no preference yet — keep
 * their local choice" from "someone else's language — start from the device".
 *
 * The decision itself lives in `@/lib/localeOwnership`; this file only reads
 * and writes the browser state around it.
 */

/** The stored locale's owner: `'guest'`, a user id, or absent (fresh visitor). */
const OWNER_KEY = 'dukavo.locale.owner'

export type LocaleProfileSubject = AccountLocale

function readOwner(): string | null {
  if (typeof localStorage === 'undefined') return null

  const value = localStorage.getItem(OWNER_KEY)

  return value === null || value === '' ? null : value
}

function writeOwner(owner: string): void {
  if (typeof localStorage === 'undefined') return

  localStorage.setItem(OWNER_KEY, owner)
}

/**
 * Apply the language an authenticated (or freshly restored) account asks for.
 *
 * Called from `authStore.applySession`, i.e. after bootstrap, after sign-in,
 * after two-factor completion and after a session refresh. No API call is made
 * here: the profile payload already contains the preference, so the correct
 * language is applied in the same tick the session becomes available.
 */
export function applyProfileLocale(user: LocaleProfileSubject | null): void {
  const resolution = resolveAccountLocale({
    account: user,
    owner: readOwner(),
    currentLocale: currentLocale.value,
    browserLocale: detectBrowserLocale(),
    supported: LANGUAGES.map((language) => language.code),
  })

  if (!resolution) return

  writeOwner(resolution.owner)
  setLocale(resolution.locale as Locale)
}

/**
 * Switch the interface language, persist ownership, and — when signed in —
 * store the choice on the account so it follows the person to another device.
 *
 * The profile write is intentionally fire-and-forget: switching language must
 * be instantaneous and must never fail because the network is slow. A failed
 * write leaves the local choice in place, which is the same state a visitor
 * gets, and the next successful switch retries it.
 */
export function persistLocalePreference(locale: Locale, userId: number | null): void {
  setLocale(locale)
  writeOwner(localeOwnerToken(userId))

  if (userId === null) return

  void updateProfile({ locale }).catch(() => {
    // The local switch already succeeded; a stale remote preference is
    // corrected on the next switch or when preferences are saved explicitly.
  })
}

/**
 * Remember that an account now owns the stored language without changing it.
 * Used after the profile form has persisted `locale` through its own call.
 */
export function claimLocaleFor(userId: number | null): void {
  writeOwner(localeOwnerToken(userId))
}
