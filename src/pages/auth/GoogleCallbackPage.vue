<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { LoaderCircle, ShieldAlert } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { ACCOUNT_STATUS_ROUTE } from '@/lib/authDestination'
import { ApiError } from '@/lib/axiosClient'

/**
 * The landing point of the server-owned Google OAuth flow.
 *
 * Google returns to the API, which validates the identity and redirects here
 * with a short-lived, single-use ticket. The ticket is exchanged for a Dukavo
 * session; it is never itself a credential and cannot be replayed. A pending
 * second factor is handed to the sign-in screen through `sessionStorage` rather
 * than the URL, because a challenge token must not end up in browser history.
 */

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { store: auth } = useAuth()
const { setHeader } = useAuthPageHeader()

const error = ref<string | null>(null)

setHeader({
  eyebrow: t('auth.loginEyebrow'),
  title: t('auth.googleConnectingTitle'),
  subtitle: t('auth.googleConnectingSubtitle'),
})

onMounted(async () => {
  const ticket = typeof route.query.ticket === 'string' ? route.query.ticket : ''

  if (!ticket) {
    error.value = t('auth.googleFailed')
    return
  }

  try {
    const challenge = await auth.completeGoogleTicket(ticket)

    if (challenge) {
      sessionStorage.setItem('dukavo.google.challenge', JSON.stringify(challenge))
      await router.replace({ name: 'auth.login', query: { googleTwoFactor: '1' } })
      return
    }

    await router.replace(auth.needsOnboarding ? { name: 'onboarding.preferences' } : auth.homeDestination)
  } catch (caught) {
    if (caught instanceof ApiError && caught.code === 'account_suspended') {
      await router.replace({ name: ACCOUNT_STATUS_ROUTE, query: { status: 'suspended' } })
      return
    }

    if (caught instanceof ApiError && caught.code === 'google_account_unverified') {
      error.value = t('auth.googleUnverifiedAccount')
      return
    }

    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('auth.googleFailed')
  }
})
</script>

<template>
  <div class="flex flex-col items-center justify-center py-16 text-center">
    <template v-if="error">
      <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-danger-soft text-danger-ink ring-1 ring-danger-border">
        <ShieldAlert class="size-7" aria-hidden="true" />
      </span>
      <p class="text-sm leading-6 text-muted">{{ error }}</p>
      <RouterLink
        to="/login"
        class="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
      >
        {{ t('auth.backToSignIn') }}
      </RouterLink>
    </template>

    <template v-else>
      <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-soft-border">
        <LoaderCircle class="size-7 animate-spin" aria-hidden="true" />
      </span>
      <p class="text-sm leading-6 text-muted" role="status">{{ t('auth.googleVerifying') }}</p>
    </template>
  </div>
</template>
