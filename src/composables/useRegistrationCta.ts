import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { fetchRegistrationConfig } from '@/services/registrationService'
import { usePublicAnalytics } from '@/composables/usePublicAnalytics'
import type { RegistrationConfig } from '@/types/registration'

/**
 * Public call-to-action resolution.
 *
 * The decision belongs to the server: registration is open only when both the
 * configuration flag and the `public_registration` feature flag allow it. The
 * result is cached for the session so a header, hero, pricing grid and footer
 * do not each fetch the same answer. A failed read points at the sign-up page
 * and lets the form explain that registration is currently closed.
 */

let cached: RegistrationConfig | null = null
let pending: Promise<RegistrationConfig | null> | null = null

function load(): Promise<RegistrationConfig | null> {
  if (cached) return Promise.resolve(cached)

  pending ??= fetchRegistrationConfig()
    .then((config) => {
      cached = config
      return config
    })
    .catch(() => null)
    .finally(() => {
      pending = null
    })

  return pending
}

export function useRegistrationCta() {
  const config = ref<RegistrationConfig | null>(cached)
  const ready = ref(cached !== null)
  const route = useRoute()
  const { trackRegisterClick } = usePublicAnalytics()

  onMounted(async () => {
    config.value = await load()
    ready.value = true
  })

  const registrationOpen = computed(() => config.value?.registration_enabled === true)

  /** Where a generic "get started" button should go. */
  const target = computed(() => '/register')

  /** The label follows the current registration state, not just the URL. */
  const labelKey = computed(() =>
    registrationOpen.value
      ? ('marketing.nav.registerCta' as const)
      : ('marketing.nav.registerCtaUnavailable' as const),
  )

  /**
   * A plan card's destination. A published-but-unpurchasable plan cannot be
   * registered for, so it routes to the contact form with its slug intact.
   */
  function planTarget(slug: string, purchaseAvailable: boolean): string {
    if (purchaseAvailable) {
      return `/register?plan=${encodeURIComponent(slug)}`
    }

    return `/contact?plan=${encodeURIComponent(slug)}`
  }

  /**
   * Record a registration intent from any CTA that uses this shared resolver.
   * The tracker supplies the event/session/visitor identifiers; only the path is
   * supplied by the page, keeping the request free of user or tenant context.
   */
  function trackRegistrationCta(path: string = route.path): void {
    trackRegisterClick(path)
  }

  return { config, ready, registrationOpen, target, labelKey, planTarget, trackRegistrationCta }
}
