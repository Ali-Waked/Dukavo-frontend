import { reactive, readonly } from 'vue'

/**
 * The auth layout owns the page header, but the page owns the words.
 *
 * Slots cannot flow from a RouterView child back up into its layout, so auth
 * pages publish their eyebrow/title/subtitle here and AuthLayout renders the
 * single shared header. The alternative — every page drawing its own heading —
 * is exactly what produced four different title sizes on the old screens.
 *
 * Module-level state is safe here: only one auth route is mounted at a time and
 * each page sets the header synchronously during setup.
 */

interface AuthPageHeader {
  eyebrow: string
  title: string
  subtitle: string
}

const state = reactive<AuthPageHeader>({ eyebrow: '', title: '', subtitle: '' })

export const authPageHeader = readonly(state)

export function setAuthPageHeader(next: Partial<AuthPageHeader>): void {
  state.eyebrow = next.eyebrow ?? ''
  state.title = next.title ?? ''
  state.subtitle = next.subtitle ?? ''
}

export function useAuthPageHeader() {
  return { header: authPageHeader, setHeader: setAuthPageHeader }
}
