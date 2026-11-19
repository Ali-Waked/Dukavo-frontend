import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'
import { useToastStore } from '@/stores/toastStore'
import { resolveTenantSwitchRoute } from '@/lib/tenantNavigation'
import { t } from '@/i18n'

/**
 * The one path a workspace change takes through the SPA.
 *
 * Order is deliberate: validate/apply the context first (the backend decides
 * whether the choice is legal), then decide whether the current page survives,
 * then replace the history entry. The dashboard shell keys its pages off the
 * resulting context generation, so re-navigating to the same path still
 * rebuilds the page and refetches its data.
 */
export function useTenantSwitcher() {
  const auth = useAuthStore()
  const router = useRouter()
  const route = useRoute()
  const toasts = useToastStore()

  async function applyChange(change: () => Promise<unknown>): Promise<void> {
    try {
      await change()
    } catch {
      toasts.error(t('workspace.switchFailed'))
      return
    }

    const target = resolveTenantSwitchRoute(route, {
      activeTenantId: auth.activeTenant?.id ?? null,
      isPlatformMode: auth.isPlatformMode,
      can: auth.can,
      canFeature: auth.canFeature,
      homeDestination: auth.homeDestination,
    })

    await router.replace(target)
  }

  function switchToWorkspace(slug: string): Promise<void> {
    if (!slug || slug === auth.activeTenant?.slug) {
      return Promise.resolve()
    }

    return applyChange(() => auth.switchTenant(slug))
  }

  function switchToPlatform(): Promise<void> {
    if (auth.isPlatformMode) {
      return Promise.resolve()
    }

    return applyChange(() => auth.enterPlatformMode())
  }

  return { switchToWorkspace, switchToPlatform }
}
