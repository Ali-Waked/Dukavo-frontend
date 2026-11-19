/**
 * The account half of the locale decision, kept free of Vue, Pinia and HTTP.
 *
 * `@/lib/localePreference` applies the result to the i18n module and to the
 * profile API; this module only answers "which language should be shown, and
 * which account should the stored choice be attributed to". Keeping it pure is
 * what makes the sign-in/sign-out/account-switch rules testable without a
 * browser or a backend.
 */

export const GUEST_OWNER = 'guest'

export interface AccountLocale {
  id: number
  locale?: string | null
  /** Null until the account has completed or skipped the preferences flow. */
  preferences_initialized_at?: string | null
}

export interface LocaleResolution {
  locale: string
  /** The value to store in `dukavo.locale.owner`. */
  owner: string
}

/** The owner token for an account, or the guest marker when signed out. */
export function localeOwnerToken(userId: number | null): string {
  return userId === null ? GUEST_OWNER : String(userId)
}

/**
 * Resolve the language for an account without touching the DOM.
 *
 * Rules, in order:
 *
 *  1. A saved profile preference (only meaningful once preferences are
 *     initialized) always wins, on every device.
 *  2. An account without a preference keeps the language already on screen
 *     when it belongs to the guest or to that same account.
 *  3. A different account without a preference starts from the device
 *     language — it never inherits the previous account's choice.
 *
 * A `null` account (sign-out) returns `null`: the visible language is left
 * alone, and the owner token is deliberately not reset so the next account can
 * be compared against it.
 */
export function resolveAccountLocale(params: {
  account: AccountLocale | null
  /** Raw `dukavo.locale.owner` value, if any. */
  owner: string | null
  /** The locale currently rendered. */
  currentLocale: string
  /** Fresh device language, used when an account must not inherit. */
  browserLocale: string
  /** Languages the interface actually ships. */
  supported: readonly string[]
}): LocaleResolution | null {
  const { account, owner, currentLocale, browserLocale, supported } = params

  if (account === null) {
    return null
  }

  const saved = account.locale ?? null
  const explicit =
    account.preferences_initialized_at != null &&
    saved !== null &&
    supported.includes(saved)

  const token = localeOwnerToken(account.id)

  if (explicit) {
    return { locale: saved as string, owner: token }
  }

  if (owner !== null && owner !== GUEST_OWNER && owner !== token) {
    return { locale: browserLocale, owner: token }
  }

  return { locale: currentLocale, owner: token }
}
