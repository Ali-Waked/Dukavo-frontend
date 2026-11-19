<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Rocket,
} from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import { createCategory, fetchCategories } from '@/services/categoryService'
import { createProduct } from '@/services/productService'
import { fetchOnboardingProgress, saveOnboardingProgress } from '@/services/registrationService'
import { fetchStores } from '@/services/storeService'
import { createShippingZone } from '@/services/storefrontService'
import { fetchWorkspaceSettings, updateWorkspaceSettings } from '@/services/tenantService'
import type { Category, Store } from '@/types/catalogue'
import type { OnboardingProgress, OnboardingProgressPayload } from '@/types/registration'
import type { WorkspaceSettings } from '@/types/profile'

/**
 * The guided setup checklist.
 *
 * Thirteen optional steps, in the order a merchant actually opens a shop. The
 * wizard never blocks the dashboard and never invents data: inline forms write
 * through the real catalogue/settings endpoints, and deep-linked steps hand the
 * merchant to the screen that owns that module.
 *
 * Progress is stored server-side (`/tenant/onboarding/progress`) so leaving and
 * resuming works across devices. A step is "done" only when it was completed or
 * explicitly skipped; opening it is not completion.
 */

type InlineKind = 'business' | 'language' | 'categories' | 'product' | 'shipping'

interface WizardStep {
  n: number
  titleKey: MessageKey
  bodyKey: MessageKey
  inline?: InlineKind
  /** Route of the module that owns a deep-linked step. */
  to?: string
  moduleKey?: MessageKey
  permission?: string
}

const TOTAL_STEPS = 13

const steps: WizardStep[] = [
  { n: 1, titleKey: 'setup.business.title', bodyKey: 'setup.business.body', inline: 'business' },
  {
    n: 2,
    titleKey: 'setup.store.title',
    bodyKey: 'setup.store.body',
    to: '/stores',
    moduleKey: 'nav.stores',
    permission: 'stores.view',
  },
  {
    n: 3,
    titleKey: 'setup.branding.title',
    bodyKey: 'setup.branding.body',
    to: '/storefront',
    moduleKey: 'nav.storefront',
    permission: 'storefront.view',
  },
  { n: 4, titleKey: 'setup.language.title', bodyKey: 'setup.language.body', inline: 'language' },
  {
    n: 5,
    titleKey: 'setup.currency.title',
    bodyKey: 'setup.currency.body',
    to: '/stores',
    moduleKey: 'nav.stores',
    permission: 'stores.view',
  },
  { n: 6, titleKey: 'setup.categories.title', bodyKey: 'setup.categories.body', inline: 'categories' },
  { n: 7, titleKey: 'setup.product.title', bodyKey: 'setup.product.body', inline: 'product' },
  {
    n: 8,
    titleKey: 'setup.inventory.title',
    bodyKey: 'setup.inventory.body',
    to: '/inventory',
    moduleKey: 'nav.inventory',
    permission: 'inventory.view',
  },
  { n: 9, titleKey: 'setup.shipping.title', bodyKey: 'setup.shipping.body', inline: 'shipping' },
  {
    n: 10,
    titleKey: 'setup.payments.title',
    bodyKey: 'setup.payments.body',
    to: '/payments',
    moduleKey: 'nav.payments',
    permission: 'payments.view',
  },
  {
    n: 11,
    titleKey: 'setup.channels.title',
    bodyKey: 'setup.channels.body',
    to: '/connect',
    moduleKey: 'nav.integrations',
    permission: 'integrations.view',
  },
  {
    n: 12,
    titleKey: 'setup.ai.title',
    bodyKey: 'setup.ai.body',
    to: '/ai/settings',
    moduleKey: 'nav.aiSettings',
    permission: 'ai_settings.view',
  },
  { n: 13, titleKey: 'setup.preview.title', bodyKey: 'setup.preview.body' },
]

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()
const router = useRouter()

const loading = ref(true)
const loadError = ref<string | null>(null)
const error = ref<string | null>(null)
const saving = ref(false)

const current = ref(1)
const completed = ref<number[]>([])
const skipped = ref<number[]>([])
const data = ref<Record<string, unknown>>({})
const serverComplete = ref(false)

const stores = ref<Store[]>([])
const categories = ref<Category[]>([])
const locale = ref('en')

const business = reactive({
  name: '',
  email: '',
  phone: '',
  timezone: '',
})

const categoryForm = reactive({ name: '', nameAr: '' })
const productForm = reactive({
  name: '',
  price: '',
  sku: '',
  stock: '0',
  categoryId: '',
})
const shippingForm = reactive({ name: '', city: '', fee: '', threshold: '' })

const step = computed(() => steps.find((entry) => entry.n === current.value) ?? steps[0]!)
const isRtl = computed(() => locale.value === 'ar')

const defaultStore = computed<Store | null>(
  () => stores.value.find((store) => store.is_default) ?? stores.value[0] ?? null,
)

const storefrontTarget = computed(() => {
  const tenantSlug = auth.activeTenant?.slug
  const store = defaultStore.value
  if (!tenantSlug || !store) return null

  return router.resolve({
    name: 'storefront.home',
    params: { tenantSlug, storeSlug: store.slug },
  }).href
})

const doneCount = computed(
  () => new Set([...completed.value, ...skipped.value].filter((n) => n >= 1 && n <= TOTAL_STEPS)).size,
)
const progressPercent = computed(() => Math.round((doneCount.value / TOTAL_STEPS) * 100))
const allDone = computed(() => doneCount.value >= TOTAL_STEPS)
const isComplete = computed(() => serverComplete.value || allDone.value)

const languageOptions = computed(() => [
  { value: 'en', label: t('language.en') },
  { value: 'ar', label: t('language.ar') },
])

const categoryOptions = computed(() => [
  { value: '', label: t('setup.product.noCategory') },
  ...categories.value.map((category) => ({ value: String(category.id), label: category.name })),
])

const can = (permission?: string): boolean => !permission || auth.can(permission)

function isDone(stepNumber: number): boolean {
  return completed.value.includes(stepNumber) || skipped.value.includes(stepNumber)
}

function isSkipped(stepNumber: number): boolean {
  return skipped.value.includes(stepNumber)
}

function apply(progress: OnboardingProgress): void {
  completed.value = [...progress.completed_steps]
  skipped.value = [...progress.skipped_steps]
  data.value = { ...progress.data }
  serverComplete.value = progress.is_complete
  current.value = Math.min(Math.max(1, progress.current_step), TOTAL_STEPS)
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function persist(extra: OnboardingProgressPayload = {}, silent = false): Promise<boolean> {
  try {
    const result = await saveOnboardingProgress({
      current_step: current.value,
      completed_steps: completed.value,
      skipped_steps: skipped.value,
      data: data.value,
      ...extra,
    })
    apply(result)
    return true
  } catch (caught) {
    if (!silent) error.value = errorMessage(caught)
    return false
  }
}

function nextPending(after: number): number {
  for (let n = after + 1; n <= TOTAL_STEPS; n += 1) {
    if (!isDone(n)) return n
  }
  for (let n = 1; n < after; n += 1) {
    if (!isDone(n)) return n
  }
  return after
}

async function completeStep(stepNumber: number, extraData?: Record<string, unknown>): Promise<void> {
  if (extraData) data.value = { ...data.value, ...extraData }
  completed.value = [...new Set([...completed.value, stepNumber])].sort((a, b) => a - b)
  skipped.value = skipped.value.filter((n) => n !== stepNumber)
  current.value = nextPending(stepNumber)
  if (await persist()) toast.success(t('setup.saved'))
}

async function skipStep(): Promise<void> {
  const stepNumber = current.value
  skipped.value = [...new Set([...skipped.value, stepNumber])].sort((a, b) => a - b)
  completed.value = completed.value.filter((n) => n !== stepNumber)
  current.value = nextPending(stepNumber)
  if (await persist()) toast.info(t('setup.saved'))
}

async function markDone(): Promise<void> {
  await completeStep(current.value)
}

function goTo(stepNumber: number): void {
  current.value = stepNumber
  void persist({ current_step: stepNumber }, true)
}

function previous(): void {
  if (current.value > 1) goTo(current.value - 1)
}

function next(): void {
  if (current.value < TOTAL_STEPS) goTo(current.value + 1)
}

async function saveAndExit(): Promise<void> {
  saving.value = true
  try {
    await persist()
    await router.push('/dashboard')
  } finally {
    saving.value = false
  }
}

async function finish(): Promise<void> {
  saving.value = true
  error.value = null
  try {
    const result = await saveOnboardingProgress({
      current_step: TOTAL_STEPS,
      completed_steps: completed.value,
      skipped_steps: skipped.value,
      data: data.value,
      completed: true,
    })
    apply(result)
    toast.success(t('setup.completeTitle'))
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

async function skipAll(): Promise<void> {
  saving.value = true
  try {
    await saveOnboardingProgress({
      current_step: current.value,
      completed_steps: completed.value,
      skipped_steps: skipped.value,
      data: data.value,
      completed: true,
    })
    await router.push('/dashboard')
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

/* --------------------------------------------------------------- inline forms */

function capture(errorCaught: unknown): void {
  error.value = errorMessage(errorCaught)
}

async function submitBusiness(): Promise<void> {
  error.value = null
  if (!business.name.trim()) {
    error.value = t('validation.required')
    return
  }

  saving.value = true
  try {
    await updateWorkspaceSettings({
      name: business.name.trim(),
      contact_email: business.email.trim() || null,
      phone: business.phone.trim() || null,
      timezone: business.timezone.trim() || undefined,
    })
    await completeStep(1, { business: { name: business.name.trim() } })
  } catch (caught) {
    capture(caught)
  } finally {
    saving.value = false
  }
}

async function submitLanguage(): Promise<void> {
  error.value = null
  if (!auth.can('settings.manage')) {
    error.value = t('setup.needsPermission')
    return
  }

  saving.value = true
  try {
    await updateWorkspaceSettings({ locale: locale.value })
    await completeStep(4, { locale: locale.value })
  } catch (caught) {
    capture(caught)
  } finally {
    saving.value = false
  }
}

async function submitCategory(): Promise<void> {
  error.value = null
  if (!categoryForm.name.trim()) {
    error.value = t('validation.required')
    return
  }

  saving.value = true
  try {
    const created = await createCategory({
      name: categoryForm.name.trim(),
      name_ar: categoryForm.nameAr.trim() || null,
    })
    categories.value = [...categories.value, created]
    categoryForm.name = ''
    categoryForm.nameAr = ''
    await completeStep(6, { category_id: created.id })
  } catch (caught) {
    capture(caught)
  } finally {
    saving.value = false
  }
}

async function submitProduct(): Promise<void> {
  error.value = null
  const price = Number(productForm.price)
  const stock = Number(productForm.stock)

  if (!productForm.name.trim()) {
    error.value = t('validation.required')
    return
  }
  if (!Number.isFinite(price) || price < 0) {
    error.value = t('validation.required')
    return
  }

  saving.value = true
  try {
    const created = await createProduct({
      name: productForm.name.trim(),
      sku: productForm.sku.trim() || null,
      price,
      status: 'active',
      category_id: productForm.categoryId ? Number(productForm.categoryId) : null,
      store_id: defaultStore.value?.id ?? null,
      variants: [
        {
          name: productForm.name.trim(),
          price,
          sku: productForm.sku.trim() || null,
          is_default: true,
          initial_quantity: Number.isFinite(stock) ? Math.max(0, stock) : 0,
        },
      ],
    })
    productForm.name = ''
    productForm.price = ''
    productForm.sku = ''
    productForm.stock = '0'
    await completeStep(7, { product_slug: created.slug })
  } catch (caught) {
    capture(caught)
  } finally {
    saving.value = false
  }
}

async function submitShipping(): Promise<void> {
  error.value = null
  const store = defaultStore.value
  const fee = Number(shippingForm.fee)
  const threshold = shippingForm.threshold.trim() === '' ? null : Number(shippingForm.threshold)

  if (!store) {
    error.value = t('setup.previewUnavailable')
    return
  }
  if (!shippingForm.name.trim() || !Number.isFinite(fee) || fee < 0) {
    error.value = t('validation.required')
    return
  }

  saving.value = true
  try {
    await createShippingZone(store.id, {
      name: shippingForm.name.trim(),
      city: shippingForm.city.trim() || null,
      fee,
      free_shipping_threshold: threshold !== null && Number.isFinite(threshold) ? threshold : null,
    })
    shippingForm.name = ''
    shippingForm.city = ''
    shippingForm.fee = ''
    shippingForm.threshold = ''
    await completeStep(9)
  } catch (caught) {
    capture(caught)
  } finally {
    saving.value = false
  }
}

/* --------------------------------------------------------------------- load */

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [progress, settings] = await Promise.all([
      fetchOnboardingProgress(),
      fetchWorkspaceSettings().catch(() => null as WorkspaceSettings | null),
      fetchStores().then((list) => {
        stores.value = list
      }).catch(() => undefined),
      fetchCategories().then((list) => {
        categories.value = list
      }).catch(() => undefined),
    ])

    apply(progress)
    serverComplete.value = progress.is_complete

    const storedBusiness = progress.data.business as { name?: string } | undefined
    business.name = settings?.name ?? storedBusiness?.name ?? auth.activeTenant?.name ?? ''
    business.email = settings?.contact_email ?? ''
    business.phone = settings?.phone ?? ''
    business.timezone = settings?.timezone ?? auth.user?.timezone ?? ''
    locale.value = settings?.locale === 'ar' ? 'ar' : 'en'
    if (typeof progress.data.locale === 'string') {
      locale.value = progress.data.locale === 'ar' ? 'ar' : 'en'
    }
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 class="text-h1 font-semibold tracking-tight text-ink">{{ t('setup.title') }}</h1>
        <p class="mt-1 max-w-2xl text-body text-muted">{{ t('setup.subtitle') }}</p>
      </div>
      <BaseButton variant="ghost" :disabled="saving" @click="skipAll">
        {{ t('setup.skipAll') }}
      </BaseButton>
    </div>

    <div v-if="loading" class="grid place-items-center py-20">
      <BaseSpinner />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <template v-else>
      <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
        {{ error }}
      </BaseAlert>

      <!-- Progress -->
      <div class="surface p-5">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-medium text-ink">
            {{ t('setup.progress', { done: doneCount, total: TOTAL_STEPS }) }}
          </p>
          <p class="text-caption tabular-nums text-muted">
            {{ t('setup.percent', { percent: progressPercent }) }}
          </p>
        </div>
        <div
          class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          :aria-valuenow="progressPercent"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <div
            class="h-full rounded-full bg-brand-600 transition-[width]"
            :style="{ width: `${progressPercent}%` }"
          />
        </div>
      </div>

      <!-- Completed -->
      <section
        v-if="isComplete"
        class="surface flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
      >
        <div class="flex items-start gap-3">
          <span class="grid size-10 shrink-0 place-items-center rounded-full bg-success-soft text-success-ink">
            <CheckCircle2 class="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('setup.completeTitle') }}</h2>
            <p class="mt-0.5 text-small text-muted">{{ t('setup.completeBody') }}</p>
          </div>
        </div>
        <BaseButton :icon="ArrowRight" to="/dashboard">
          {{ t('setup.goToDashboard') }}
        </BaseButton>
      </section>

      <div v-else class="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <!-- Step list -->
        <nav class="surface h-fit p-2" :aria-label="t('setup.title')">
          <ol class="space-y-1">
            <li v-for="entry in steps" :key="entry.n">
              <button
                type="button"
                class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-start text-sm transition"
                :class="
                  entry.n === current
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-muted hover:bg-surface-2 hover:text-ink'
                "
                :aria-current="entry.n === current ? 'step' : undefined"
                @click="goTo(entry.n)"
              >
                <span
                  class="grid size-6 shrink-0 place-items-center rounded-full border text-caption font-medium"
                  :class="
                    isDone(entry.n)
                      ? 'border-success-soft-border bg-success-soft text-success-ink'
                      : entry.n === current
                        ? 'border-brand-soft-border bg-surface text-brand-ink'
                        : 'border-line text-subtle'
                  "
                >
                  <Check v-if="isDone(entry.n)" class="size-3.5" aria-hidden="true" />
                  <template v-else>{{ entry.n }}</template>
                </span>
                <span class="min-w-0 flex-1 truncate">{{ t(entry.titleKey) }}</span>
                <span
                  v-if="isSkipped(entry.n)"
                  class="shrink-0 text-caption text-subtle"
                >
                  {{ t('setup.skipped') }}
                </span>
              </button>
            </li>
          </ol>
        </nav>

        <!-- Active step -->
        <section class="surface p-5 sm:p-6" :dir="isRtl && step.inline === 'language' ? 'rtl' : undefined">
          <p class="text-caption font-medium uppercase tracking-wide text-subtle">
            {{ t('setup.stepOf', { current: step.n, total: TOTAL_STEPS }) }}
          </p>
          <h2 class="mt-1 text-h2 font-semibold text-ink">{{ t(step.titleKey) }}</h2>
          <p class="mt-1 max-w-2xl text-small text-muted">{{ t(step.bodyKey) }}</p>

          <!-- 1. Business -->
          <form v-if="step.inline === 'business'" class="mt-5 space-y-4" novalidate @submit.prevent="submitBusiness">
            <BaseInput v-model="business.name" :label="t('setup.business.name')" required />
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="business.email" type="email" :label="t('setup.business.email')" />
              <BaseInput v-model="business.phone" type="tel" :label="t('setup.business.phone')" />
            </div>
            <BaseInput
              v-model="business.timezone"
              :label="t('setup.business.timezone')"
              :hint="t('common.optional')"
            />
            <BaseButton type="submit" :loading="saving">
              {{ t('setup.business.save') }}
            </BaseButton>
          </form>

          <!-- 4. Language -->
          <form v-else-if="step.inline === 'language'" class="mt-5 space-y-4" novalidate @submit.prevent="submitLanguage">
            <BaseSelect
              v-model="locale"
              :label="t('setup.language.label')"
              :options="languageOptions"
            />
            <BaseAlert v-if="!can('settings.manage')" tone="warning">
              {{ t('setup.needsPermission') }}
            </BaseAlert>
            <BaseButton type="submit" :loading="saving" :disabled="!can('settings.manage')">
              {{ t('setup.language.save') }}
            </BaseButton>
          </form>

          <!-- 6. Categories -->
          <form v-else-if="step.inline === 'categories'" class="mt-5 space-y-4" novalidate @submit.prevent="submitCategory">
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="categoryForm.name" :label="t('setup.categories.name')" required />
              <BaseInput v-model="categoryForm.nameAr" :label="t('setup.categories.nameAr')" dir="rtl" />
            </div>
            <BaseButton type="submit" :loading="saving">
              {{ t('setup.categories.create') }}
            </BaseButton>

            <ul v-if="categories.length > 0" class="divide-y divide-line border-t border-line pt-3">
              <li v-for="category in categories.slice(0, 8)" :key="category.id" class="flex items-center gap-2 py-2 text-sm text-muted">
                <Check class="size-4 text-success-ink" aria-hidden="true" />
                {{ category.name }}
              </li>
            </ul>
          </form>

          <!-- 7. Product -->
          <form v-else-if="step.inline === 'product'" class="mt-5 space-y-4" novalidate @submit.prevent="submitProduct">
            <BaseInput v-model="productForm.name" :label="t('setup.product.name')" required />
            <div class="grid gap-4 sm:grid-cols-3">
              <BaseInput v-model="productForm.price" type="number" min="0" step="0.01" :label="t('setup.product.price')" required />
              <BaseInput v-model="productForm.sku" :label="t('setup.product.sku')" :hint="t('common.optional')" />
              <BaseInput v-model="productForm.stock" type="number" min="0" step="1" :label="t('setup.product.stock')" />
            </div>
            <BaseSelect
              v-model="productForm.categoryId"
              :label="t('setup.product.category')"
              :options="categoryOptions"
            />
            <BaseButton type="submit" :loading="saving" :disabled="!defaultStore">
              {{ t('setup.product.create') }}
            </BaseButton>
            <p v-if="!defaultStore" class="text-small text-muted">{{ t('setup.previewUnavailable') }}</p>
          </form>

          <!-- 9. Shipping -->
          <form v-else-if="step.inline === 'shipping'" class="mt-5 space-y-4" novalidate @submit.prevent="submitShipping">
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="shippingForm.name" :label="t('setup.shipping.name')" required />
              <BaseInput v-model="shippingForm.city" :label="t('setup.shipping.city')" :hint="t('common.optional')" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="shippingForm.fee" type="number" min="0" step="0.01" :label="t('setup.shipping.fee')" required />
              <BaseInput v-model="shippingForm.threshold" type="number" min="0" step="0.01" :label="t('setup.shipping.threshold')" :hint="t('common.optional')" />
            </div>
            <BaseButton type="submit" :loading="saving" :disabled="!defaultStore">
              {{ t('setup.shipping.create') }}
            </BaseButton>
            <p v-if="!defaultStore" class="text-small text-muted">{{ t('setup.previewUnavailable') }}</p>
          </form>

          <!-- 13. Preview -->
          <div v-else-if="step.n === 13" class="mt-5 space-y-3">
            <BaseButton v-if="storefrontTarget" :icon="ExternalLink" :to="storefrontTarget">
              {{ t('setup.preview.open') }}
            </BaseButton>
            <BaseAlert v-else tone="info">{{ t('setup.previewUnavailable') }}</BaseAlert>
            <p class="text-small text-muted">{{ t('setup.preview.hint') }}</p>
          </div>

          <!-- Deep-linked module step -->
          <div v-else class="mt-5 space-y-3">
            <BaseButton
              v-if="step.to && can(step.permission)"
              :icon="ExternalLink"
              :to="step.to"
              variant="secondary"
            >
              {{ t('setup.openModule', { module: step.moduleKey ? t(step.moduleKey) : '' }) }}
            </BaseButton>
            <BaseAlert v-else-if="!can(step.permission)" tone="warning">
              {{ t('setup.needsPermission') }}
            </BaseAlert>
          </div>

          <!-- Step actions -->
          <div class="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div class="flex flex-wrap items-center gap-2">
              <BaseButton variant="ghost" :icon="ArrowLeft" :disabled="current === 1 || saving" @click="previous">
                {{ t('setup.back') }}
              </BaseButton>
              <BaseButton
                v-if="!isDone(current)"
                variant="ghost"
                :disabled="saving"
                @click="skipStep"
              >
                {{ t('setup.skip') }}
              </BaseButton>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <BaseButton
                v-if="!isDone(current)"
                variant="secondary"
                :icon="Check"
                :disabled="saving"
                @click="markDone"
              >
                {{ t('setup.markDone') }}
              </BaseButton>
              <BaseButton
                v-if="current < TOTAL_STEPS"
                :icon="ArrowRight"
                :disabled="saving"
                @click="next"
              >
                {{ t('setup.next') }}
              </BaseButton>
              <BaseButton
                v-else
                :icon="Rocket"
                :loading="saving"
                @click="finish"
              >
                {{ t('setup.finish') }}
              </BaseButton>
            </div>
          </div>

          <div class="mt-4">
            <BaseButton variant="link" size="sm" :disabled="saving" @click="saveAndExit">
              {{ t('setup.saveAndExit') }}
            </BaseButton>
          </div>
        </section>
      </div>
    </template>
  </div>
</template>
