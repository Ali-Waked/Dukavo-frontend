import { watch } from 'vue'
import { useI18n } from '@/i18n'

/**
 * Re-run a loader when the interface language changes.
 *
 * Public content is translated on the server from the request's locale, so a
 * language switch has to refetch it — translating the surrounding labels alone
 * leaves the article, FAQ entry or legal document in the previous language.
 * This is the one place that rule lives; every localized surface uses it
 * instead of hand-rolling a watcher and forgetting one page.
 *
 * The callback owns its own loading/error state, which keeps panels from
 * flashing a skeleton over content that is already on screen.
 */
export function useLocaleRefresh(reload: () => void | Promise<void>): void {
  const { locale } = useI18n()

  watch(locale, () => void reload())
}
