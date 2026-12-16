<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch, watchEffect } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import {
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  Store,
  User,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { LANGUAGES, isSupportedLocale } from '@/i18n/languages'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useToast } from '@/composables/useToast'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import { useRegistrationDraft } from '@/composables/useRegistrationDraft'
import { resendVerification } from '@/services/authService'
import { ApiError } from '@/lib/axiosClient'
import {
  fetchRegistrationConfig,
  fetchRegistrationCountries,
  newRegistrationKey,
  parseSignedQuery,
  registerTenant,
  fetchRegistrationStatus,
} from '@/services/registrationService'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import AuthStepper from '@/components/auth/AuthStepper.vue'
import AuthFormActions from '@/components/auth/AuthFormActions.vue'
import PhoneInput from '@/components/auth/PhoneInput.vue'
import PasswordInput from '@/components/auth/PasswordInput.vue'
import PasswordStrengthMeter from '@/components/auth/PasswordStrengthMeter.vue'
import PlanCard from '@/components/auth/PlanCard.vue'
import SelectField from '@/components/auth/SelectField.vue'
import SummaryCard from '@/components/auth/SummaryCard.vue'
import type { CountryOption } from '@/types/profile'
import type {
  RegistrationConfig,
  RegistrationPlan,
  RegistrationResult,
  RegistrationStatus,
} from '@/types/registration'
import { formatCurrency } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * Public merchant registration as a four-step wizard plus the server's answer.
 *
 * The first four steps only collect intent. Nothing is persisted until the
 * review step, where one POST receives a stable idempotency key. The fifth
 * state is the server's lifecycle: it polls the signed status link so the
 * visitor never sees an invented "ready" state.
 *
 * The form draft is mirrored to sessionStorage without the password, so a
 * refresh does not lose progress. All API calls and the request payload remain
 * exactly as they were; this is a UI-only restructure.
 */

const { t, locale, dir } = useI18n()
const route = useRoute()
const router = useRouter()
const toast = useToast()
const { setHeader } = useAuthPageHeader()
const { draft, save: saveDraft, clear: clearDraft } = useRegistrationDraft()

const config = ref<RegistrationConfig | null>(null)
const countries = ref<CountryOption[]>([])
const countriesLoading = ref(true)
const countriesFailed = ref(false)
const loading = ref(true)
const loadError = ref<string | null>(null)
const submitting = ref(false)
const formError = ref<string | null>(null)
const step = ref(1)
const stepTransition = ref(dir.value === 'rtl' ? 'auth-step-rtl' : 'auth-step-ltr')

const result = ref<RegistrationResult | null>(null)
const liveStatus = ref<RegistrationStatus | null>(null)
const statusLoading = ref(false)
const statusError = ref<string | null>(null)
const resending = ref(false)
const resent = ref(false)

const idempotencyKey = ref(newRegistrationKey())

const form = reactive({
  name: '',
  email: '',
  phone: '',
  password: '',
  password_confirmation: '',
  business_name: '',
  store_name: '',
  country: '',
  locale: locale.value,
  plan_slug: '',
  terms: false,
})

const errors = reactive<Record<string, string>>({})

const TOTAL_STEPS = 4

const stepMeta = computed(() => [
  { label: t('register.stepAccount'), icon: User },
  { label: t('register.stepBusiness'), icon: Store },
  { label: t('register.stepPlan'), icon: CreditCard },
  { label: t('register.stepReview'), icon: CheckCircle2 },
])

const stepCopy = computed(() => [
  { title: t('auth.title.createAccount'), subtitle: t('auth.subtitle.createAccount') },
  { title: t('auth.title.business'), subtitle: t('auth.subtitle.business') },
  { title: t('auth.title.plan'), subtitle: t('auth.subtitle.plan') },
  { title: t('auth.title.review'), subtitle: t('auth.subtitle.review') },
  { title: t('auth.title.created'), subtitle: t('auth.subtitle.created') },
])

watchEffect(() => {
  const copy = stepCopy.value[Math.min(step.value, 5) - 1]
  const closed = config.value !== null && config.value.registration_enabled !== true
  setHeader({
    eyebrow: closed
      ? t('register.eyebrow')
      : step.value > TOTAL_STEPS
        ? t('register.stepDone')
        : t('register.eyebrow'),
    title: closed ? t('register.closedTitle') : (copy?.title ?? ''),
    subtitle: closed ? t('register.closedBody') : (copy?.subtitle ?? ''),
  })
})

// Restore a session draft. Passwords are intentionally absent from storage.
if (draft.value) {
  const saved = draft.value
  form.name = saved.name
  form.email = saved.email
  form.phone = saved.phone
  form.business_name = saved.business_name
  form.store_name = saved.store_name
  form.country = saved.country
  form.locale = isSupportedLocale(saved.locale) ? saved.locale : locale.value
  form.plan_slug = saved.plan_slug
  form.terms = saved.terms
  step.value = saved.step
}

watch(
  [form, step],
  () => {
    if (step.value > TOTAL_STEPS) return
    saveDraft({
      step: step.value,
      name: form.name,
      email: form.email,
      phone: form.phone,
      business_name: form.business_name,
      store_name: form.store_name,
      country: form.country,
      locale: form.locale,
      plan_slug: form.plan_slug,
      terms: form.terms,
    })
  },
  { deep: true },
)

const plans = computed(() =>
  (config.value?.plans.filter((plan) => plan.active) ?? []).slice().sort((a, b) => {
    const aFree = a.price !== null && a.price <= 0 ? 0 : 1
    const bFree = b.price !== null && b.price <= 0 ? 0 : 1
    return aFree - bFree || (a.sort_order ?? 0) - (b.sort_order ?? 0)
  }),
)

const countryOptions = computed(() =>
  countries.value.map((country) => ({ value: country.iso2, label: country.name })),
)

const selectedPlan = computed(
  () => plans.value.find((plan) => plan.slug === form.plan_slug) ?? null,
)

const languageOptions = computed(() =>
  LANGUAGES.filter((language) => !config.value || config.value.locales.includes(language.code)).map(
    (language) => ({ value: language.code, label: language.label }),
  ),
)

const registrationOpen = computed(() => config.value?.registration_enabled === true)

const reviewGroups = computed(() => [
  {
    title: t('register.reviewAccount'),
    step: 1,
    rows: [
      { label: t('register.fullName'), value: form.name },
      { label: t('register.email'), value: form.email },
    ],
  },
  {
    title: t('register.reviewBusiness'),
    step: 2,
    rows: [
      { label: t('register.businessName'), value: form.business_name },
      { label: t('register.reviewStore'), value: form.store_name || form.business_name },
      { label: t('register.country'), value: form.country },
    ],
  },
  {
    title: t('register.reviewPlan'),
    step: 3,
    rows: [
      { label: t('register.plan'), value: selectedPlan.value?.name ?? t('register.planFree') },
      {
        label: selectedPlan.value ? planPrice(selectedPlan.value) : t('register.planFreeHint'),
        value: selectedPlan.value?.billing_interval ?? '',
      },
    ],
  },
])

function planPrice(plan: RegistrationPlan): string {
  if (plan.price === null) return t('register.planNoPrice')
  if (plan.price <= 0) return t('register.planFree')
  return formatCurrency(plan.price, plan.currency)
}

function intervalLabel(plan: RegistrationPlan): string {
  if (plan.billing_interval === 'yearly') return t('registrationStatus.perYear')
  if (plan.billing_interval === 'one_time') return t('registrationStatus.oneTime')
  return t('registrationStatus.perMonth')
}

function canSelectPlan(plan: RegistrationPlan): boolean {
  if (!plan.purchase_available) return false
  if (plan.price !== null && plan.price > 0 && config.value?.paid_checkout_available !== true) {
    return false
  }
  return true
}

function choosePlan(slug: string): void {
  const plan = plans.value.find((candidate) => candidate.slug === slug)
  if (!plan || !canSelectPlan(plan)) return
  form.plan_slug = slug
  delete errors.plan_slug
}

/** Arrow keys move through selectable plans in reading order, including RTL. */
async function onPlanKeydown(event: KeyboardEvent): Promise<void> {
  const forwardKeys = dir.value === 'rtl' ? ['ArrowLeft', 'ArrowUp'] : ['ArrowRight', 'ArrowDown']
  const backwardKeys = dir.value === 'rtl' ? ['ArrowRight', 'ArrowDown'] : ['ArrowLeft', 'ArrowUp']
  if (![...forwardKeys, ...backwardKeys].includes(event.key)) return

  const available = plans.value.filter(canSelectPlan)
  if (!available.length) return
  event.preventDefault()

  const current = available.findIndex((plan) => plan.slug === form.plan_slug)
  const stepBy = forwardKeys.includes(event.key) ? 1 : -1
  const next = available[(current + stepBy + available.length) % available.length]
  if (!next) return
  choosePlan(next.slug)

  await nextTick()
  document
    .querySelector<HTMLElement>(`[data-plan-slug="${next.slug}"] [role="radio"]`)
    ?.focus()
}

function changeStep(next: number): void {
  if (next === step.value || next < 1 || next > TOTAL_STEPS + 1) return
  stepTransition.value = dir.value === 'rtl' ? 'auth-step-rtl' : 'auth-step-ltr'
  step.value = next
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function clearErrors(fields: string[]): void {
  for (const field of fields) delete errors[field]
}

function fieldError(field: string): string | null {
  switch (field) {
    case 'name':
    case 'business_name':
      return form[field as 'name' | 'business_name'].trim() ? null : t('validation.required')
    case 'email':
      if (!form.email.trim()) return t('validation.required')
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim()) ? null : t('validation.email')
    case 'password': {
      const p = form.password
      if (p.length < 12) return t('register.passwordMinLength', { min: 12 })
      if (!/[a-z]/.test(p) || !/[A-Z]/.test(p)) return t('register.passwordMixedCase')
      if (!/\d/.test(p)) return t('register.passwordNumber')
      if (!/[^A-Za-z0-9]/.test(p)) return t('register.passwordSymbol')
      return null
    }
    case 'password_confirmation':
      return form.password_confirmation === form.password ? null : t('validation.passwordMatch')
    case 'plan_slug':
      return form.plan_slug ? null : t('register.errors.planUnavailable')
    case 'terms':
      return form.terms ? null : t('register.errors.terms')
    default:
      return null
  }
}

function onBlur(field: string): void {
  const message = fieldError(field)
  if (message) errors[field] = message
  else delete errors[field]
}

async function focusFields(fields: string[]): Promise<void> {
  await nextTick()
  const selector = fields.map((field) => `[name="${field}"]`).join(',')
  const target =
    document.querySelector<HTMLElement>(selector) ??
    document.querySelector<HTMLElement>('[aria-invalid="true"]') ??
    document.querySelector<HTMLElement>('[role="radio"]')

  target?.focus()
  target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
}

const fieldsByStep: Record<number, string[]> = {
  1: ['name', 'email', 'password', 'password_confirmation'],
  2: ['business_name', 'store_name', 'country', 'locale'],
  3: ['plan_slug'],
  4: ['terms'],
}

function validateStep(target: number, focus = false): boolean {
  const fields = fieldsByStep[target] ?? []
  clearErrors(fields)

  if (target === 1) {
    for (const field of fields) {
      const message = fieldError(field)
      if (message) errors[field] = message
    }
  }

  if (target === 2 && !form.business_name.trim()) {
    errors.business_name = t('validation.required')
  }

  if (target === 3 && !form.plan_slug) {
    errors.plan_slug = t('register.errors.planUnavailable')
  }

  if (target === 4 && !form.terms) {
    errors.terms = t('register.errors.terms')
  }

  const valid = fields.every((field) => !errors[field])
  if (!valid && focus) void focusFields(fields)
  return valid
}

function next(): void {
  if (!validateStep(step.value, true)) return
  if (step.value < TOTAL_STEPS) changeStep(step.value + 1)
}

function back(): void {
  if (step.value > 1) changeStep(step.value - 1)
}

function edit(target: number): void {
  if (target >= 1 && target <= TOTAL_STEPS) changeStep(target)
}

function captureServerError(caught: ApiError): void {
  if (caught.fields) {
    for (const [field, messages] of Object.entries(caught.fields)) {
      if (messages[0]) errors[field] = messages[0]
    }
  }

  if (caught.status === 409) {
    formError.value = caught.message || t('register.errors.closed')
    return
  }

  if (caught.status === 422 && errors.email) {
    formError.value = t('register.errors.emailTaken')
    return
  }

  if (!formError.value) formError.value = caught.message || t('error.title')

  const fieldSteps: Record<string, number> = {
    name: 1,
    email: 1,
    phone: 1,
    password: 1,
    password_confirmation: 1,
    business_name: 2,
    store_name: 2,
    country: 2,
    locale: 2,
    plan_slug: 3,
    terms: 4,
  }
  const first = Object.keys(errors).find((field) => fieldSteps[field])
  if (first) changeStep(fieldSteps[first] ?? 1)
}

async function refreshStatus(initial = true): Promise<void> {
  if (!result.value || !statusDestination.value) return

  if (initial) statusLoading.value = true
  statusError.value = null

  try {
    const signed = parseSignedQuery(result.value.status_path)
    if (!signed) throw new ApiError(t('registrationStatus.invalidBody'), 403)

    liveStatus.value = await fetchRegistrationStatus(result.value.tenant.id, signed)
  } catch (caught) {
    statusError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('register.statusUnavailable')
  } finally {
    statusLoading.value = false
  }
}

function startStatusPolling(): void {
  if (statusTimer) clearInterval(statusTimer)
  statusTimer = setInterval(() => {
    const status = liveStatus.value?.lifecycle?.status
    if (status && ['active', 'rejected', 'suspended'].includes(status)) {
      if (statusTimer) clearInterval(statusTimer)
      statusTimer = null
      return
    }
    void refreshStatus(false)
  }, 20000)
}

async function submit(): Promise<void> {
  if (submitting.value) return

  const invalidStep = [1, 2, 3, 4].find((number) => !validateStep(number))
  if (invalidStep) {
    changeStep(invalidStep)
    void focusFields(fieldsByStep[invalidStep] ?? [])
    return
  }

  formError.value = null
  submitting.value = true

  try {
    const created = await registerTenant(
      {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        password: form.password,
        password_confirmation: form.password_confirmation,
        business_name: form.business_name.trim(),
        store_name: form.store_name.trim() || null,
        country: form.country || null,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        locale: form.locale || null,
        plan_slug: form.plan_slug || null,
        billing_interval: selectedPlan.value?.billing_interval ?? null,
        terms: form.terms,
      },
      idempotencyKey.value,
    )

    result.value = created
    liveStatus.value = created
    clearDraft()

    // Registration is not activation. When the server issued a code, the
    // visitor continues on the verification screen with the address already
    // filled in; the workspace status stays visible after verification.
    if (created.verification?.required && created.verification.sent) {
      toast.success(t('register.codeSent'))
      await router.replace({
        name: 'auth.verify-email',
        query: { email: form.email.trim().toLowerCase(), from: 'register' },
      })
      return
    }

    changeStep(5)
    toast.success(t('register.successTitle'))
    void refreshStatus().then(() => startStatusPolling())
  } catch (caught) {
    if (caught instanceof ApiError && caught.isNetworkError) {
      formError.value = t('auth.networkError')
    } else if (caught instanceof ApiError && caught.status === 429) {
      formError.value = t('auth.rateLimited')
    } else if (caught instanceof ApiError) {
      captureServerError(caught)
    } else {
      formError.value = t('error.title')
    }
  } finally {
    submitting.value = false
  }
}

async function resend(): Promise<void> {
  if (resending.value || !form.email.trim()) return
  resending.value = true

  try {
    await resendVerification(form.email.trim().toLowerCase())
    resent.value = true
    toast.success(t('register.resent'))
  } catch (caught) {
    formError.value =
      caught instanceof ApiError && caught.status === 429
        ? t('auth.rateLimited')
        : caught instanceof ApiError && caught.isNetworkError
          ? t('auth.networkError')
          : t('error.title')
  } finally {
    resending.value = false
  }
}

function openCheckout(): void {
  if (subscription.value?.checkout_url) window.location.assign(subscription.value.checkout_url)
}

let statusTimer: ReturnType<typeof setInterval> | null = null

onMounted(async () => {
  const requested = typeof route.query.plan === 'string' ? route.query.plan : ''

  try {
    config.value = await fetchRegistrationConfig()
  } catch (caught) {
    loadError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : t('register.loadFailed')
    loading.value = false
    return
  }

  const available = plans.value.filter(canSelectPlan)
  const saved = draft.value?.plan_slug ?? ''
  const preferred =
    available.find((plan) => plan.slug === requested) ??
    available.find((plan) => plan.slug === saved) ??
    available.find((plan) => plan.price !== null && plan.price <= 0) ??
    available[0]

  if (preferred) form.plan_slug = preferred.slug

  countriesLoading.value = true
  try {
    const countryResult = await fetchRegistrationCountries()
    countries.value = countryResult.countries
    if (countryResult.default && !form.country) form.country = countryResult.default
  } catch {
    countries.value = []
    countriesFailed.value = true
  } finally {
    countriesLoading.value = false
  }

  loading.value = false
})

onBeforeUnmount(() => {
  if (statusTimer) clearInterval(statusTimer)
})

/**
 * Plan names and descriptions come from the server in the request language.
 * Refetching keeps the cards translated without replacing a valid selection.
 */
useLocaleRefresh(async () => {
  form.locale = locale.value

  try {
    const refreshed = await fetchRegistrationConfig()
    config.value = refreshed

    if (
      form.plan_slug &&
      !refreshed.plans.some(
        (plan) => plan.slug === form.plan_slug && plan.active && canSelectPlan(plan),
      )
    ) {
      const available = refreshed.plans.filter((plan) => plan.active && canSelectPlan(plan))
      form.plan_slug =
        available.find((plan) => plan.price !== null && plan.price <= 0)?.slug ??
        available[0]?.slug ??
        ''
    }
  } catch {
    // The existing catalogue stays usable; labels still switch immediately.
  }
})

const lifecycle = computed(
  () => liveStatus.value?.lifecycle ?? result.value?.lifecycle ?? null,
)

const subscription = computed(
  () => liveStatus.value?.subscription ?? result.value?.subscription ?? null,
)

const statusDestination = computed(() => {
  if (!result.value) return null
  const signed = parseSignedQuery(result.value.status_path)
  const query = new URLSearchParams({
    tenant: String(result.value.tenant.id),
    expires: signed?.expires ?? '',
    signature: signed?.signature ?? '',
  })

  return `/registration-status?${query.toString()}`
})

const successNote = computed(() => {
  if (!result.value) return ''

  switch (lifecycle.value?.status) {
    case 'pending_email_verification':
      return t('register.emailPending')
    case 'pending_payment':
      return t('register.pendingPayment')
    case 'pending_admin_approval':
      return t('register.pendingApproval')
    case 'active':
      return t('register.emailVerified')
    case 'rejected':
    case 'suspended':
      return t('registrationStatus.subtitle', { workspace: result.value.tenant.name })
    default:
      return t('register.successBody', {
        email: form.email.trim(),
        workspace: result.value.tenant.name,
      })
  }
})

const nextSteps = computed(() => {
  const paid = (selectedPlan.value?.price ?? 0) > 0
  return [
    t('register.successNext1'),
    paid ? t('register.successNext2Plan') : t('register.successNext2'),
    t('register.successNext3'),
  ]
})
</script>

<template>
  <div class="space-y-6">
    <!-- Skeleton while the public config and country catalogue load. -->
    <div v-if="loading" class="space-y-4" role="status" :aria-label="t('state.loading')">
      <span class="sr-only">{{ t('state.loading') }}</span>
      <span class="shimmer block h-3 w-40 rounded" aria-hidden="true" />
      <span class="shimmer block h-3 w-full rounded" aria-hidden="true" />
      <span class="shimmer block h-12 w-full rounded-xl" aria-hidden="true" />
      <span class="shimmer block h-12 w-full rounded-xl" aria-hidden="true" />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <template v-else-if="!registrationOpen">
      <div class="flex flex-col items-center text-center">
        <span class="grid size-14 place-items-center rounded-2xl bg-warning-soft text-warning-ink">
          <ShieldCheck class="size-7" aria-hidden="true" />
        </span>
        <div class="mt-7 flex w-full flex-wrap justify-center gap-3">
          <BaseButton variant="accent" size="lg" to="/contact">{{ t('registrationStatus.contactSupport') }}</BaseButton>
          <BaseButton size="lg" variant="secondary" to="/login">{{ t('register.signIn') }}</BaseButton>
        </div>
      </div>
    </template>

    <template v-else-if="step <= TOTAL_STEPS">
      <AuthStepper :steps="stepMeta" :current="step" @navigate="edit" />

      <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
        {{ formError }}
      </BaseAlert>

      <form id="register-form" novalidate @submit.prevent="step === 4 ? submit() : next()">
        <Transition :name="stepTransition" mode="out-in">
          <!-- Step 1 — account -->
          <section v-if="step === 1" key="account" class="space-y-5">
            <div class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <User class="size-5" aria-hidden="true" />
              </span>
              <p class="text-small leading-5 text-muted">{{ t('register.accountIntro') }}</p>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput
                v-model="form.name"
                name="name"
                :label="t('register.fullName')"
                :placeholder="t('register.fullNamePlaceholder')"
                :error="errors.name"
                :success="!!form.name && !errors.name"
                autocomplete="name"
                auth
                required
                @blur="onBlur('name')"
              />
              <BaseInput
                v-model="form.email"
                name="email"
                type="email"
                :label="t('register.email')"
                :error="errors.email"
                :success="!!form.email && !errors.email"
                autocomplete="email"
                inputmode="email"
                field-dir="ltr"
                auth
                required
                @blur="onBlur('email')"
              />
            </div>

            <PhoneInput
              v-model="form.phone"
              :countries="countries"
              :country-iso="form.country"
              :label="t('register.phone')"
              :hint="t('register.phoneHint')"
              :error="errors.phone"
              :loading="countriesLoading"
              :list-failed="countriesFailed"
              name="phone"
              @blur="onBlur('phone')"
            />

            <div class="grid gap-5 sm:grid-cols-2">
              <div>
                <PasswordInput
                  v-model="form.password"
                  name="password"
                  :label="t('register.password')"
                  :hint="t('register.passwordHint')"
                  :error="errors.password"
                  autocomplete="new-password"
                  required
                  @blur="onBlur('password')"
                />
                <PasswordStrengthMeter :password="form.password" class="mt-3" />
              </div>

              <PasswordInput
                v-model="form.password_confirmation"
                name="password_confirmation"
                :label="t('register.passwordConfirmation')"
                :error="errors.password_confirmation"
                autocomplete="new-password"
                required
                @blur="onBlur('password_confirmation')"
              />
            </div>
          </section>

          <!-- Step 2 — business -->
          <section v-else-if="step === 2" key="business" class="space-y-5">
            <div class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <Store class="size-5" aria-hidden="true" />
              </span>
              <div>
                <p class="text-small leading-5 text-muted">{{ t('register.businessIntro') }}</p>
                <p class="mt-1 text-small text-subtle">{{ t('register.businessWhy') }}</p>
              </div>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput
                v-model="form.business_name"
                name="business_name"
                :label="t('register.businessName')"
                :placeholder="t('register.businessNamePlaceholder')"
                :error="errors.business_name"
                autocomplete="organization"
                auth
                required
                @blur="onBlur('business_name')"
              />
              <BaseInput
                v-model="form.store_name"
                name="store_name"
                :label="t('register.storeName')"
                :hint="t('register.storeNameHint')"
                :error="errors.store_name"
                auth
                @blur="onBlur('store_name')"
              />
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
              <SelectField
                v-model="form.country"
                :options="countryOptions"
                :label="t('register.country')"
                :placeholder="t('register.countryPlaceholder')"
                :empty-message="t('auth.field.countriesEmpty')"
                :error="errors.country"
                :loading="countriesLoading"
                :disabled="countriesFailed"
                name="country"
              />
              <BaseSelect
                v-model="form.locale"
                name="locale"
                :label="t('register.language')"
                :options="languageOptions"
                :error="errors.locale"
              />
            </div>
          </section>

          <!-- Step 3 — plan -->
          <section v-else-if="step === 3" key="plan" class="space-y-5">
            <div class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <Sparkles class="size-5" aria-hidden="true" />
              </span>
              <div>
                <p class="text-small leading-5 text-muted">{{ t('register.planIntro') }}</p>
                <p v-if="!config?.paid_checkout_available" class="mt-1 text-small text-warning-ink">
                  {{ t('register.checkoutUnavailable') }}
                </p>
              </div>
            </div>

            <div
              v-if="plans.length"
              class="grid gap-3 sm:grid-cols-2"
              role="radiogroup"
              :aria-label="t('register.plan')"
              @keydown="onPlanKeydown"
            >
              <PlanCard
                v-for="plan in plans"
                :key="plan.id"
                :data-plan-slug="plan.slug"
                :plan="plan"
                :selected="form.plan_slug === plan.slug"
                :selectable="canSelectPlan(plan)"
                :price-label="planPrice(plan)"
                :interval-label="plan.price !== null && plan.price > 0 ? intervalLabel(plan) : ''"
                @select="choosePlan"
              />
            </div>
            <p v-else class="text-body text-muted">{{ t('register.planFreeHint') }}</p>

            <p v-if="errors.plan_slug" class="text-small text-danger-ink" role="alert">
              {{ errors.plan_slug }}
            </p>

            <BaseAlert v-if="config?.approval_required" tone="info">
              {{ t('register.approvalNotice') }}
            </BaseAlert>
          </section>

          <!-- Step 4 — review -->
          <section v-else key="review" class="space-y-5">
            <div class="flex items-start gap-3">
              <span class="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <CheckCircle2 class="size-5" aria-hidden="true" />
              </span>
              <p class="text-small leading-5 text-muted">{{ t('register.reviewIntro') }}</p>
            </div>

            <SummaryCard :groups="reviewGroups" @edit="edit" />

            <div class="space-y-2 border-t border-line pt-5">
              <BaseCheckbox
                v-model="form.terms"
                name="terms"
                :label="t('register.terms')"
                :error="errors.terms"
                required
                @blur="onBlur('terms')"
              />
              <div class="flex flex-wrap items-center gap-x-4 gap-y-1 ps-7">
                <RouterLink to="/terms" class="min-h-11 inline-flex items-center text-small font-semibold text-brand-ink underline-offset-4 hover:underline">
                  {{ t('register.termsLink') }}
                </RouterLink>
                <RouterLink to="/privacy" class="min-h-11 inline-flex items-center text-small font-semibold text-brand-ink underline-offset-4 hover:underline">
                  {{ t('register.privacyLink') }}
                </RouterLink>
              </div>
            </div>
          </section>
        </Transition>

        <AuthFormActions
          :back-label="step > 1 ? t('register.back') : undefined"
          :primary-label="step < 4 ? t('register.next') : t('register.submit')"
          :loading-label="t('register.submitting')"
          :loading="submitting"
          @back="back"
          @submit="step === 4 ? submit() : next()"
        />
      </form>

      <p class="border-t border-line pt-5 text-center text-small text-muted">
        {{ t('register.haveAccount') }}
        <RouterLink to="/login" class="font-semibold text-brand-ink underline-offset-4 hover:underline">
          {{ t('register.signIn') }}
        </RouterLink>
      </p>
    </template>

    <!-- Server lifecycle state -->
    <section v-else class="space-y-6">
      <div class="flex flex-col items-center text-center">
        <span class="relative mb-5 grid size-16 place-items-center rounded-2xl bg-success-soft text-success-ink ring-1 ring-success-border">
          <span class="auth-check-ring absolute inset-0 rounded-2xl border border-success" aria-hidden="true" />
          <Rocket class="auth-check-pop size-7" aria-hidden="true" />
        </span>
        <h2 class="text-h2 font-semibold tracking-tight text-ink">
          {{ t('register.successWelcome', { name: form.name.trim() }) }}
        </h2>
        <p class="mt-2 max-w-lg text-body leading-6 text-muted">{{ successNote }}</p>

        <div v-if="lifecycle" class="mt-4">
          <BaseBadge :tone="statusTone(lifecycle.status)" dot>
            {{ lifecycle.status_label }}
          </BaseBadge>
        </div>
      </div>

      <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>
      <BaseAlert v-else-if="statusError" tone="warning">{{ statusError }}</BaseAlert>

      <BaseAlert v-if="lifecycle?.status === 'pending_email_verification'" tone="info">
        <div class="space-y-3">
          <p>{{ t('auth.success.verifyPrompt') }}</p>
          <BaseButton
            variant="secondary"
            :icon="RefreshCw"
            :loading="resending"
            @click="resend"
          >
            {{ t('register.resendVerification') }}
          </BaseButton>
          <p v-if="resent" class="text-small font-medium text-success-ink">{{ t('register.resent') }}</p>
        </div>
      </BaseAlert>

      <div v-else-if="lifecycle?.status === 'pending_payment'" class="space-y-3">
        <BaseButton v-if="subscription?.checkout_url" variant="accent" :icon="CreditCard" size="lg" @click="openCheckout">
          {{ t('registrationStatus.checkout') }}
        </BaseButton>
        <BaseAlert v-else tone="warning">
          {{ t('registrationStatus.checkoutUnavailable') }}
        </BaseAlert>
      </div>

      <div class="rounded-2xl border border-line bg-surface-2/60 p-4">
        <p class="text-caption font-semibold tracking-wide text-subtle">
          {{ t('register.successWhatNext') }}
        </p>
        <ol class="mt-3 space-y-2">
          <li v-for="(note, index) in nextSteps" :key="note" class="flex items-start gap-2.5 text-body text-muted">
            <span class="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-caption font-bold text-brand-ink">
              {{ index + 1 }}
            </span>
            <span>{{ note }}</span>
          </li>
        </ol>
      </div>

      <div class="flex flex-wrap gap-3">
        <BaseButton v-if="lifecycle?.status === 'active'" variant="accent" size="lg" to="/dashboard">
          {{ t('auth.success.dashboard') }}
        </BaseButton>
        <BaseButton v-if="statusDestination" size="lg" variant="secondary" :to="statusDestination">
          {{ t('register.viewStatus') }}
        </BaseButton>
        <BaseButton size="lg" variant="ghost" to="/login">
          {{ t('registrationStatus.goToSignIn') }}
        </BaseButton>
      </div>

      <p v-if="statusLoading" class="flex items-center justify-center gap-2 text-caption text-subtle" role="status">
        <LoaderCircle class="size-3.5 animate-spin" aria-hidden="true" />
        {{ t('registrationStatus.loading') }}
      </p>
    </section>
  </div>
</template>
