<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watchEffect } from 'vue'
import type { ComponentPublicInstance } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { CheckCircle2, LoaderCircle, MailCheck, ShieldAlert } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchAuthOptions, resendVerification, verifyEmailCode } from '@/services/authService'
import { verifyRegistrationEmail } from '@/services/registrationService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import type { VerifyEmailResult } from '@/types/registration'

/**
 * Email verification landing page, wrapped in the shared AuthLayout.
 *
 * Three visitors arrive here, and each is answered with what the server
 * actually knows:
 *
 * - A legacy signed link from an older verification email is still consumed
 *   against the API and explained.
 * - A newly registered visitor (or a signed-in account that has not verified)
 *   enters the six-digit code from the email. The code is generated, hashed and
 *   attempt-limited by the server; nothing on this page can mark an address
 *   verified on its own.
 * - A visitor with neither a link nor an address is offered sign-in instead of
 *   an empty form.
 */

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const { store: auth, user } = useAuth()
const toast = useToast()
const { setHeader } = useAuthPageHeader()

const signedUser = computed(() => (typeof route.query.user === 'string' ? route.query.user : ''))
const signedExpires = computed(() => (typeof route.query.expires === 'string' ? route.query.expires : ''))
const signedSignature = computed(() =>
  typeof route.query.signature === 'string' ? route.query.signature : '',
)

const isSignedLink = computed(
  () => signedUser.value !== '' && signedExpires.value !== '' && signedSignature.value !== '',
)

/* ---------------------------------------------------------------- signed link */

const verifying = ref(false)
const verified = ref<VerifyEmailResult | null>(null)
const verifyError = ref<string | null>(null)

const lifecycle = computed(() => verified.value?.lifecycle ?? null)
const workspaceName = computed(() => verified.value?.tenant?.name ?? '')

const verifyBodyKey = computed(() => {
  switch (lifecycle.value?.status) {
    case 'active':
      return 'registrationStatus.activeBody'
    case 'pending_payment':
      return 'registrationStatus.pendingPaymentBody'
    case 'pending_admin_approval':
      return 'registrationStatus.pendingApprovalBody'
    default:
      return 'registrationStatus.pendingEmailBody'
  }
})

/* ---------------------------------------------------------------------- code */

/** Address the code was sent to: the signed-in account, or the registration query. */
const email = computed(() => {
  const fromQuery = typeof route.query.email === 'string' ? route.query.email.trim().toLowerCase() : ''

  return user.value?.email ?? (fromQuery !== '' ? fromQuery : '')
})

const codeLength = ref(6)
const ttlMinutes = ref(10)
const cooldownSeconds = ref(60)
const digits = reactive<string[]>(Array.from({ length: 6 }, () => ''))
const inputs = ref<HTMLInputElement[]>([])

function setInputRef(element: Element | ComponentPublicInstance | null, index: number): void {
  if (element instanceof HTMLInputElement) {
    inputs.value[index] = element
  }
}

const submitting = ref(false)
const sending = ref(false)
const notice = ref<string | null>(null)
const error = ref<string | null>(null)
const completed = ref(false)
const cooldown = ref(0)

let timer: ReturnType<typeof setInterval> | null = null

const code = computed(() => digits.slice(0, codeLength.value).join(''))
const codeComplete = computed(() => code.value.length === codeLength.value && /^\d+$/.test(code.value))

function startCooldown(seconds: number): void {
  if (timer) clearInterval(timer)
  cooldown.value = Math.max(0, seconds)
  if (cooldown.value === 0) return

  timer = setInterval(() => {
    cooldown.value = Math.max(0, cooldown.value - 1)
    if (cooldown.value === 0 && timer) {
      clearInterval(timer)
      timer = null
    }
  }, 1000)
}

watchEffect(() => {
  let title = t('auth.verifyCodeTitle')
  let subtitle = t('auth.verifyCodeSubtitle', { email: email.value })

  if (isSignedLink.value) {
    if (verifying.value) {
      title = t('registrationStatus.title')
      subtitle = t('registrationStatus.loading')
    } else if (verified.value && lifecycle.value) {
      title = t('register.confirmEmail')
      subtitle = t(verifyBodyKey.value, { workspace: workspaceName.value })
    } else {
      title = t('registrationStatus.invalidTitle')
      subtitle = verifyError.value ?? t('registrationStatus.invalidBody')
    }
  } else if (completed.value) {
    title = t('auth.verifyCodeSuccessTitle')
    subtitle = t('auth.verifyCodeSuccessBody')
  } else if (email.value === '') {
    title = t('registrationStatus.invalidTitle')
    subtitle = t('registrationStatus.invalidBody')
  }

  setHeader({ eyebrow: t('auth.eyebrow.verification'), title, subtitle })
})

function setDigit(index: number, value: string): void {
  const clean = value.replace(/\D+/g, '')

  if (clean === '') {
    digits[index] = ''
    return
  }

  // Typing or pasting several digits fills the boxes in order, which makes a
  // one-time-code autofill and a pasted code both work without extra handling.
  for (let offset = 0; offset < clean.length && index + offset < codeLength.value; offset += 1) {
    digits[index + offset] = clean[offset] ?? ''
  }

  const next = Math.min(codeLength.value - 1, index + clean.length)
  void nextTick(() => inputs.value[next]?.focus())
}

function onKeydown(index: number, event: KeyboardEvent): void {
  if (event.key === 'Backspace' && digits[index] === '' && index > 0) {
    digits[index - 1] = ''
    void nextTick(() => inputs.value[index - 1]?.focus())
  }

  if (event.key === 'ArrowLeft' && index > 0) {
    event.preventDefault()
    inputs.value[index - 1]?.focus()
  }

  if (event.key === 'ArrowRight' && index < codeLength.value - 1) {
    event.preventDefault()
    inputs.value[index + 1]?.focus()
  }
}

function describe(caught: unknown): string {
  if (caught instanceof ApiError) {
    if (caught.isNetworkError) return t('auth.networkError')
    if (caught.status === 429) return t('auth.rateLimited')

    switch (caught.code) {
      case 'verification_code_invalid':
        return t('auth.verifyCodeInvalid')
      case 'verification_code_expired':
        return t('auth.verifyCodeExpired')
      case 'verification_code_locked':
        return t('auth.verifyCodeLocked')
      case 'account_suspended':
        return t('auth.accountSuspended')
      case 'verification_resend_cooldown':
        return t('auth.verifyCodeCooldown')
      default:
        return caught.message || t('error.title')
    }
  }

  return t('error.title')
}

async function submit(): Promise<void> {
  if (submitting.value || !codeComplete.value || email.value === '') return

  submitting.value = true
  error.value = null
  notice.value = null

  try {
    const result = await verifyEmailCode(email.value, code.value)
    completed.value = true

    if (auth.isAuthenticated) {
      await auth.refreshSession()
      toast.success(t('auth.verifyCodeSuccessToast'))
      await router.replace(auth.homeDestination)
      return
    }

    toast.success(t('auth.verifyCodeSuccessToast'))

    if (result.tenant?.slug) {
      await router.replace({ name: 'auth.login', query: { verified: '1' } })
    }
  } catch (caught) {
    error.value = describe(caught)
    digits.fill('')
    void nextTick(() => inputs.value[0]?.focus())
  } finally {
    submitting.value = false
  }
}

async function resend(): Promise<void> {
  if (sending.value || cooldown.value > 0 || email.value === '') return

  sending.value = true
  error.value = null
  notice.value = null

  try {
    await resendVerification(email.value)
    notice.value = t('auth.verifyCodeResent')
    toast.success(t('auth.verifyCodeResent'))
    startCooldown(cooldownSeconds.value)
  } catch (caught) {
    error.value = describe(caught)
  } finally {
    sending.value = false
  }
}

async function verifySignedLink(): Promise<void> {
  if (!isSignedLink.value) return

  verifying.value = true
  verifyError.value = null
  try {
    verified.value = await verifyRegistrationEmail(signedUser.value, {
      expires: signedExpires.value,
      signature: signedSignature.value,
    })
  } catch (caught) {
    verifyError.value =
      caught instanceof ApiError && caught.status === 403
        ? t('registrationStatus.invalidBody')
        : caught instanceof ApiError && caught.isNetworkError
          ? t('auth.networkError')
          : t('error.title')
  } finally {
    verifying.value = false
  }
}

onMounted(async () => {
  if (isSignedLink.value) {
    await verifySignedLink()
    return
  }

  try {
    const options = await fetchAuthOptions()
    codeLength.value = Math.min(8, Math.max(4, options.email_verification.length || 6))
    ttlMinutes.value = options.email_verification.ttl_minutes || 10
    cooldownSeconds.value = options.email_verification.resend_cooldown_seconds || 60

    if (digits.length !== codeLength.value) {
      digits.length = codeLength.value
      for (let index = 0; index < codeLength.value; index += 1) {
        digits[index] ??= ''
      }
    }
  } catch {
    // The defaults match the server's own defaults; a failed options call must
    // not block verification.
  }

  await nextTick()
  inputs.value[0]?.focus()
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div>
    <!-- Signed link from an older verification email -->
    <div v-if="isSignedLink">
      <div v-if="verifying" class="flex items-center justify-center gap-2 py-16 text-muted" role="status">
        <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
        <span>{{ t('registrationStatus.loading') }}</span>
      </div>

      <template v-else-if="verified && lifecycle">
        <div class="flex flex-col items-center text-center">
          <span class="relative mb-5 grid size-16 place-items-center rounded-2xl bg-success-soft text-success-ink ring-1 ring-success-border">
            <span class="auth-check-ring absolute inset-0 rounded-2xl border border-success" aria-hidden="true" />
            <CheckCircle2 class="auth-check-pop size-7" aria-hidden="true" />
          </span>
          <div class="mt-7 flex w-full flex-wrap justify-center gap-3">
            <BaseButton variant="accent" size="lg" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/registration-status">
              {{ t('registrationStatus.title') }}
            </BaseButton>
          </div>
        </div>
      </template>

      <template v-else>
        <div class="flex flex-col items-center text-center">
          <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-danger-soft text-danger-ink ring-1 ring-danger-border">
            <ShieldAlert class="size-7" aria-hidden="true" />
          </span>
          <div class="mt-7 flex w-full flex-wrap justify-center gap-3">
            <BaseButton variant="accent" size="lg" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
            <BaseButton size="lg" variant="ghost" to="/contact">
              {{ t('registrationStatus.contactSupport') }}
            </BaseButton>
          </div>
        </div>
      </template>
    </div>

    <!-- Six-digit verification code -->
    <div v-else-if="email !== ''">
      <div class="flex flex-col items-center text-center">
        <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-soft-border">
          <CheckCircle2 v-if="completed" class="size-7" aria-hidden="true" />
          <MailCheck v-else class="size-7" aria-hidden="true" />
        </span>

        <BaseAlert v-if="error" tone="danger" class="mt-5 w-full text-start" role="alert">
          {{ error }}
        </BaseAlert>
        <BaseAlert v-else-if="notice" tone="success" class="mt-5 w-full text-start">
          {{ notice }}
        </BaseAlert>

        <template v-if="!completed">
          <form class="mt-6 w-full space-y-5" novalidate @submit.prevent="submit">
            <div class="flex justify-center gap-2" dir="ltr">
              <input
                v-for="(_, index) in digits"
                :key="index"
                :ref="(element) => setInputRef(element, index)"
                :value="digits[index]"
                type="text"
                inputmode="numeric"
                autocomplete="one-time-code"
                maxlength="1"
                class="size-12 rounded-xl border border-line bg-surface text-center text-xl font-bold tabular-nums text-ink shadow-sm transition focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
                :aria-label="t('auth.verifyCodeDigit', { index: index + 1 })"
                @input="setDigit(index, ($event.target as HTMLInputElement).value)"
                @keydown="onKeydown(index, $event)"
              />
            </div>

            <p class="text-center text-caption text-subtle">
              {{ t('auth.verifyCodeExpires', { minutes: ttlMinutes }) }}
            </p>

            <BaseButton variant="accent"
              type="submit"
              size="lg"
              class="w-full"
              :loading="submitting"
              :disabled="!codeComplete || submitting"
            >
              {{ t('auth.verifyCodeAction') }}
            </BaseButton>
          </form>

          <div class="mt-5 flex w-full flex-wrap items-center justify-center gap-3">
            <BaseButton
              size="md"
              variant="secondary"
              :loading="sending"
              :disabled="cooldown > 0"
              @click="resend"
            >
              {{ cooldown > 0 ? t('auth.verifyCodeResendIn', { seconds: cooldown }) : t('auth.verifyCodeResend') }}
            </BaseButton>
            <RouterLink
              v-if="!auth.isAuthenticated"
              to="/login"
              class="min-h-11 inline-flex items-center text-sm font-semibold text-brand-ink underline-offset-4 hover:underline"
            >
              {{ t('auth.backToSignIn') }}
            </RouterLink>
          </div>
        </template>

        <template v-else>
          <div class="mt-7 w-full">
            <BaseButton variant="accent" size="lg" class="w-full" to="/login">
              {{ t('registrationStatus.goToSignIn') }}
            </BaseButton>
          </div>
        </template>

        <p class="mt-6 text-caption leading-5 text-subtle">
          {{ t('auth.verifyCodeSecurityNote') }}
        </p>
      </div>
    </div>

    <!-- No address and no link -->
    <div v-else class="flex flex-col items-center text-center">
      <span class="mb-5 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-soft-border">
        <MailCheck class="size-7" aria-hidden="true" />
      </span>
      <BaseButton variant="accent" size="lg" class="mt-2" to="/login">{{ t('registrationStatus.goToSignIn') }}</BaseButton>
    </div>
  </div>
</template>
