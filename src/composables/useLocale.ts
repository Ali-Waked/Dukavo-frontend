import { useI18n } from '@/i18n'
import { LANGUAGES } from '@/i18n/languages'
import type { LanguageConfig } from '@/i18n/languages'
import { persistLocalePreference } from '@/lib/localePreference'
import { useAuthStore } from '@/stores/authStore'
import type { Locale } from '@/types/enums'

/**
 * The active locale, its rendering direction and the full language list, plus
 * the action to change it.
 *
 * Rendering state lives in the i18n module, not here: locale switching, the
 * `lang`/`dir` attributes on `<html>`, localStorage persistence and browser
 * detection are that module's job (it has to run before Pinia exists). This
 * composable is the thin, typed surface the presentational layer uses, exactly
 * like `useTheme` delegates to the UI store.
 *
 * The one thing it adds is account awareness: when a language is picked while
 * signed in, the choice is written to the profile as well as locally, so it
 * follows the person to another browser. Guests keep the purely local path.
 * See `@/lib/localePreference` for the ownership rules.
 */
export function useLocale(): {
  /** Active locale code, e.g. `'en'`. */
  locale: ReturnType<typeof useI18n>['locale']
  /** Reading direction of the active locale (`rtl` | `ltr`). */
  dir: ReturnType<typeof useI18n>['dir']
  /** Every language the interface ships in — the single source of truth. */
  languages: readonly LanguageConfig[]
  /** Switch the interface language. Instant, persisted, mirrored on `<html>`. */
  setLocale: (next: Locale) => void
} {
  const { locale, dir } = useI18n()
  const auth = useAuthStore()

  /**
   * Read the id at call time rather than setup time: a language picked on the
   * sign-in page must not be written to an account that signs in later, and a
   * language picked after sign-in must be.
   */
  function setLocale(next: Locale): void {
    persistLocalePreference(next, auth.user?.id ?? null)
  }

  return {
    locale,
    dir,
    languages: LANGUAGES,
    setLocale,
  }
}
