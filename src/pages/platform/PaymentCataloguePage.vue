<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  Activity,
  CreditCard,
  ExternalLink,
  Globe,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  XCircle,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  createPlatformPaymentMethod,
  createPlatformPaymentProvider,
  deletePlatformPaymentMethod,
  deleteProviderCoverage,
  deleteProviderMethod,
  fetchPaymentWebhookEvents,
  fetchPlatformPaymentCountries,
  fetchPlatformPaymentMethods,
  fetchPlatformPaymentProviders,
  saveProviderCoverage,
  saveProviderMethod,
  updatePlatformPaymentCountry,
  updatePlatformPaymentMethod,
  updatePlatformPaymentProvider,
  updateProviderCoverage,
  updateProviderMethod,
} from '@/services/platformPaymentService'
import type {
  PaymentWebhookEvent,
  PlatformPaymentCountry,
  PlatformPaymentMethod,
  PlatformPaymentProvider,
  ProviderCoverage,
  ProviderMethod,
} from '@/types/payments'
import { formatDateTime } from '@/utils/format'

/**
 * Platform payment catalogue.
 *
 * This page decides what the product can honestly offer: which markets are
 * enabled, which providers are recorded and which customer-facing methods map
 * to a provider source id. It never displays a merchant credential, a merchant
 * connection or a webhook secret — those live only behind merchant routes.
 */

const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('platform_payments.manage'))

const tab = ref('countries')
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)

const countries = ref<PlatformPaymentCountry[]>([])
const providers = ref<PlatformPaymentProvider[]>([])
const methods = ref<PlatformPaymentMethod[]>([])
const events = ref<PaymentWebhookEvent[]>([])
const eventsMeta = ref({ current_page: 1, last_page: 1, total: 0 })
const eventsLoading = ref(false)

const tabs = computed<TabItem[]>(() => [
  { key: 'countries', label: t('payments.platform.tabCountries'), count: countries.value.length },
  { key: 'providers', label: t('payments.platform.tabProviders'), count: providers.value.length },
  { key: 'methods', label: t('payments.platform.tabMethods'), count: methods.value.length },
  { key: 'webhooks', label: t('payments.platform.tabWebhooks'), count: eventsMeta.value.total },
])

const countryOptions = computed(() =>
  countries.value.map((country) => ({
    value: country.code,
    label: `${locale.value === 'ar' ? country.name_ar : country.name} (${country.code})`,
  })),
)

const methodOptions = computed(() =>
  methods.value.map((method) => ({
    value: method.code,
    label: `${locale.value === 'ar' ? (method.name_ar || method.name) : method.name} (${method.code})`,
  })),
)

const providerOptions = computed(() =>
  providers.value.map((provider) => ({ value: String(provider.id), label: provider.name })),
)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function countryName(country: PlatformPaymentCountry): string {
  return locale.value === 'ar' ? country.name_ar : country.name
}

function methodName(method: PlatformPaymentMethod): string {
  return locale.value === 'ar' ? (method.name_ar || method.name) : method.name
}

/* ------------------------------------------------------------------ load */

async function loadCatalogue(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [countryRows, providerRows, methodRows] = await Promise.all([
      fetchPlatformPaymentCountries(),
      fetchPlatformPaymentProviders(),
      fetchPlatformPaymentMethods(),
    ])
    countries.value = countryRows
    providers.value = providerRows
    methods.value = methodRows
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadEvents(page = 1): Promise<void> {
  eventsLoading.value = true

  try {
    const result = await fetchPaymentWebhookEvents({ page, per_page: 25 })
    events.value = result.data
    eventsMeta.value = {
      current_page: result.meta.current_page,
      last_page: result.meta.last_page,
      total: result.meta.total,
    }
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    eventsLoading.value = false
  }
}

function selectTab(key: string): void {
  tab.value = key

  if (key === 'webhooks' && events.value.length === 0) {
    void loadEvents()
  }
}

/* --------------------------------------------------------------- country */

const togglingCountry = ref<number | null>(null)

async function toggleCountry(country: PlatformPaymentCountry): Promise<void> {
  if (!canManage.value || togglingCountry.value !== null) return

  togglingCountry.value = country.id
  const next = !country.is_active

  try {
    await updatePlatformPaymentCountry(country.code, { is_active: next })
    country.is_active = next
    toast.success(
      next ? t('payments.platform.countryEnabled', { country: countryName(country) }) : t('payments.platform.countryDisabled', { country: countryName(country) }),
    )
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    togglingCountry.value = null
  }
}

/* -------------------------------------------------------------- provider */

const providerOpen = ref(false)
const editingProvider = ref<PlatformPaymentProvider | null>(null)
const providerError = ref<string | null>(null)
const providerFields = ref<Record<string, string[]>>({})

const providerForm = reactive({
  code: '',
  name: '',
  status: 'pending' as 'active' | 'pending' | 'inactive',
  integration_enabled: false,
  adapter: '',
  docs_url: '',
  webhook_docs_url: '',
  notes: '',
  capabilities: '',
})

const providerStatusOptions = computed(() => [
  { value: 'active', label: t('payments.platform.statusActive') },
  { value: 'pending', label: t('payments.platform.statusPending') },
  { value: 'inactive', label: t('payments.platform.statusInactive') },
])

function openProvider(provider: PlatformPaymentProvider | null): void {
  editingProvider.value = provider
  providerError.value = null
  providerFields.value = {}
  providerForm.code = provider?.code ?? ''
  providerForm.name = provider?.name ?? ''
  providerForm.status = provider?.status ?? 'pending'
  providerForm.integration_enabled = provider?.integration_enabled ?? false
  providerForm.adapter = provider?.adapter ?? ''
  providerForm.docs_url = provider?.docs_url ?? ''
  providerForm.webhook_docs_url = provider?.webhook_docs_url ?? ''
  providerForm.notes = provider?.notes ?? ''
  providerForm.capabilities = (provider?.capabilities ?? []).join(', ')
  providerOpen.value = true
}

async function saveProvider(): Promise<void> {
  if (saving.value) return

  providerError.value = null
  providerFields.value = {}

  if (providerForm.name.trim() === '') {
    providerFields.value = { name: [t('payments.platform.nameRequired')] }
    return
  }

  saving.value = true

  const payload = {
    name: providerForm.name.trim(),
    status: providerForm.status,
    integration_enabled: providerForm.integration_enabled,
    adapter: providerForm.adapter.trim() || null,
    docs_url: providerForm.docs_url.trim() || null,
    webhook_docs_url: providerForm.webhook_docs_url.trim() || null,
    notes: providerForm.notes.trim() || null,
    capabilities: providerForm.capabilities
      .split(',')
      .map((capability) => capability.trim().toLowerCase())
      .filter((capability) => capability !== ''),
  }

  try {
    if (editingProvider.value) {
      await updatePlatformPaymentProvider(editingProvider.value.code, payload)
      toast.success(t('payments.platform.providerUpdated'))
    } else {
      await createPlatformPaymentProvider({ ...payload, code: providerForm.code.trim().toLowerCase() })
      toast.success(t('payments.platform.providerCreated'))
    }

    providerOpen.value = false
    await loadCatalogue()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      providerFields.value = caught.fields ?? {}
      providerError.value = caught.message
    } else {
      providerError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* -------------------------------------------------------------- coverage */

const coverageOpen = ref(false)
const coverageProvider = ref<PlatformPaymentProvider | null>(null)
const editingCoverage = ref<ProviderCoverage | null>(null)
const coverageError = ref<string | null>(null)
const coverageFields = ref<Record<string, string[]>>({})

const coverageForm = reactive({
  country_code: '',
  settlement_currency: '',
  merchant_onboarding: false,
  transaction_capable: false,
  source_url: '',
  notes: '',
})

function openCoverage(provider: PlatformPaymentProvider, coverage: ProviderCoverage | null): void {
  coverageProvider.value = provider
  editingCoverage.value = coverage
  coverageError.value = null
  coverageFields.value = {}
  coverageForm.country_code = coverage?.country_code ?? countries.value[0]?.code ?? ''
  coverageForm.settlement_currency =
    coverage?.settlement_currency ??
    countries.value.find((country) => country.code === coverageForm.country_code)?.currency ??
    ''
  coverageForm.merchant_onboarding = coverage?.merchant_onboarding ?? false
  coverageForm.transaction_capable = coverage?.transaction_capable ?? true
  coverageForm.source_url = coverage?.source_url ?? ''
  coverageForm.notes = coverage?.notes ?? ''
  coverageOpen.value = true
}

function syncCoverageCurrency(): void {
  const country = countries.value.find((candidate) => candidate.code === coverageForm.country_code)
  if (country) coverageForm.settlement_currency = country.currency
}

async function saveCoverage(): Promise<void> {
  if (!coverageProvider.value || saving.value) return

  saving.value = true
  coverageError.value = null
  coverageFields.value = {}

  const payload = {
    country_code: coverageForm.country_code,
    settlement_currency: coverageForm.settlement_currency,
    merchant_onboarding: coverageForm.merchant_onboarding,
    transaction_capable: coverageForm.transaction_capable,
    source_url: coverageForm.source_url.trim() || null,
    notes: coverageForm.notes.trim() || null,
  }

  try {
    if (editingCoverage.value) {
      await updateProviderCoverage(coverageProvider.value.code, editingCoverage.value.id ?? '', payload)
      toast.success(t('payments.platform.coverageUpdated'))
    } else {
      await saveProviderCoverage(coverageProvider.value.code, payload)
      toast.success(t('payments.platform.coverageCreated'))
    }

    coverageOpen.value = false
    await loadCatalogue()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      coverageFields.value = caught.fields ?? {}
      coverageError.value = caught.message
    } else {
      coverageError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

const pendingDelete = ref<{ kind: 'coverage' | 'method-link' | 'method'; label: string; providerCode?: string; id?: number } | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const target = pendingDelete.value
  if (!target || deleting.value) return

  deleting.value = true

  try {
    if (target.kind === 'coverage' && target.providerCode !== undefined) {
      await deleteProviderCoverage(target.providerCode, target.id ?? '')
    } else if (target.kind === 'method-link' && target.providerCode !== undefined) {
      await deleteProviderMethod(target.providerCode, target.id ?? '')
    } else if (target.kind === 'method') {
      await deletePlatformPaymentMethod(target.id ?? '')
    }

    pendingDelete.value = null
    toast.success(t('payments.platform.removed'))
    await loadCatalogue()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

/* ---------------------------------------------------------- provider link */

const linkOpen = ref(false)
const linkProvider = ref<PlatformPaymentProvider | null>(null)
const editingLink = ref<ProviderMethod | null>(null)
const linkError = ref<string | null>(null)
const linkFields = ref<Record<string, string[]>>({})

const linkForm = reactive({
  method_code: '',
  country_code: '',
  source_id: '',
  priority: '0',
  is_active: true,
})

function openLink(provider: PlatformPaymentProvider, method: ProviderMethod | null): void {
  linkProvider.value = provider
  editingLink.value = method
  linkError.value = null
  linkFields.value = {}
  linkForm.method_code = method?.method_code ?? methods.value[0]?.code ?? ''
  linkForm.country_code = method?.country_code ?? ''
  linkForm.source_id = method?.source_id ?? ''
  linkForm.priority = String(method?.priority ?? 0)
  linkForm.is_active = method?.is_active ?? true
  linkOpen.value = true
}

async function saveLink(): Promise<void> {
  if (!linkProvider.value || saving.value) return

  saving.value = true
  linkError.value = null
  linkFields.value = {}

  const payload = {
    method_code: linkForm.method_code,
    country_code: linkForm.country_code || null,
    source_id: linkForm.source_id.trim(),
    priority: Number(linkForm.priority) || 0,
    is_active: linkForm.is_active,
  }

  try {
    if (editingLink.value?.id) {
      await updateProviderMethod(linkProvider.value.code, editingLink.value.id, payload)
      toast.success(t('payments.platform.methodLinkUpdated'))
    } else {
      await saveProviderMethod(linkProvider.value.code, payload)
      toast.success(t('payments.platform.methodLinkCreated'))
    }

    linkOpen.value = false
    await loadCatalogue()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      linkFields.value = caught.fields ?? {}
      linkError.value = caught.message
    } else {
      linkError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* -------------------------------------------------------- method catalog */

const methodOpen = ref(false)
const editingMethod = ref<PlatformPaymentMethod | null>(null)
const methodError = ref<string | null>(null)
const methodFields = ref<Record<string, string[]>>({})

const methodForm = reactive({
  code: '',
  name: '',
  name_ar: '',
  description: '',
  description_ar: '',
  kind: 'card',
  sort_order: '0',
  is_active: true,
})

const kindOptions = computed(() => [
  { value: 'card', label: t('payments.platform.kindCard') },
  { value: 'wallet', label: t('payments.platform.kindWallet') },
  { value: 'bank', label: t('payments.platform.kindBank') },
  { value: 'bnpl', label: t('payments.platform.kindBnpl') },
])

function openMethod(method: PlatformPaymentMethod | null): void {
  editingMethod.value = method
  methodError.value = null
  methodFields.value = {}
  methodForm.code = method?.code ?? ''
  methodForm.name = method?.name ?? ''
  methodForm.name_ar = method?.name_ar ?? ''
  methodForm.description = method?.description ?? ''
  methodForm.description_ar = method?.description_ar ?? ''
  methodForm.kind = method?.kind ?? 'card'
  methodForm.sort_order = String(method?.sort_order ?? 0)
  methodForm.is_active = method?.is_active ?? true
  methodOpen.value = true
}

async function saveMethod(): Promise<void> {
  if (saving.value) return

  saving.value = true
  methodError.value = null
  methodFields.value = {}

  const payload = {
    name: methodForm.name.trim(),
    name_ar: methodForm.name_ar.trim(),
    description: methodForm.description.trim(),
    description_ar: methodForm.description_ar.trim(),
    kind: methodForm.kind,
    sort_order: Number(methodForm.sort_order) || 0,
    is_active: methodForm.is_active,
  }

  try {
    if (editingMethod.value) {
      await updatePlatformPaymentMethod(editingMethod.value.id, payload)
      toast.success(t('payments.platform.methodUpdated'))
    } else {
      await createPlatformPaymentMethod({ ...payload, code: methodForm.code.trim().toLowerCase() })
      toast.success(t('payments.platform.methodCreated'))
    }

    methodOpen.value = false
    await loadCatalogue()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      methodFields.value = caught.fields ?? {}
      methodError.value = caught.message
    } else {
      methodError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------- webhooks */

const eventOpen = ref(false)
const activeEvent = ref<PaymentWebhookEvent | null>(null)

function openEvent(event: PaymentWebhookEvent): void {
  activeEvent.value = event
  eventOpen.value = true
}

function payloadJson(event: PaymentWebhookEvent | null): string {
  return JSON.stringify(event?.payload ?? {}, null, 2)
}

onMounted(loadCatalogue)
</script>

<template>
  <div>
    <PageHeader
      :title="t('payments.platform.title')"
      :description="t('payments.platform.subtitle')"
    >
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="loadCatalogue">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('payments.platform.securityNote') }}
    </BaseAlert>

    <BaseTabs :tabs="tabs" :model-value="tab" @update:model-value="selectTab" />

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <template v-else>
      <!-- Countries -->
      <section v-if="tab === 'countries'" class="mt-4 space-y-3">
        <p class="text-sm text-muted">{{ t('payments.platform.countriesHint') }}</p>

        <ul class="divide-y divide-line rounded-lg border border-line">
          <li
            v-for="country in countries"
            :key="country.id"
            class="flex flex-wrap items-center gap-3 p-4"
          >
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-caption font-semibold text-muted">
              {{ country.code }}
            </span>

            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold text-ink">{{ countryName(country) }}</p>
              <p class="mt-0.5 text-caption text-muted">
                {{ country.currency }} ·
                {{ t('payments.platform.coverageCount', { count: country.coverage.length }) }}
              </p>
              <div v-if="country.coverage.length > 0" class="mt-1 flex flex-wrap gap-1.5">
                <span
                  v-for="coverage in country.coverage"
                  :key="coverage.id"
                  class="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-muted"
                >
                  {{ coverage.provider_name }}
                  <template v-if="!coverage.merchant_onboarding"> · {{ t('payments.platform.onboardingClosed') }}</template>
                </span>
              </div>
            </div>

            <BaseSwitch
              :model-value="country.is_active"
              :disabled="!canManage || togglingCountry === country.id"
              :aria-label="t('payments.platform.toggleCountry', { country: countryName(country) })"
              @update:model-value="toggleCountry(country)"
            />
          </li>
        </ul>
      </section>

      <!-- Providers -->
      <section v-else-if="tab === 'providers'" class="mt-4 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <p class="max-w-2xl text-sm text-muted">{{ t('payments.platform.providersHint') }}</p>

          <BaseButton v-if="canManage" :icon="Plus" size="sm" @click="openProvider(null)">
            {{ t('payments.platform.addProvider') }}
          </BaseButton>
        </div>

        <BaseEmptyState
          v-if="providers.length === 0"
          :icon="CreditCard"
          :title="t('payments.platform.noProvidersTitle')"
          :description="t('payments.platform.noProvidersBody')"
        />

        <article
          v-for="provider in providers"
          :key="provider.id"
          class="surface space-y-4 p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 text-base font-semibold text-ink">
                {{ provider.name }}
                <BaseBadge
                  :tone="provider.status === 'active' ? 'success' : provider.status === 'pending' ? 'warning' : 'neutral'"
                  dot
                >
                  {{ provider.status_label }}
                </BaseBadge>
                <BaseBadge :tone="provider.integration_enabled ? 'info' : 'neutral'">
                  {{ provider.integration_enabled ? t('payments.platform.integrationOn') : t('payments.platform.integrationOff') }}
                </BaseBadge>
              </p>
              <p class="mt-1 text-caption text-muted">
                <span class="font-mono" dir="ltr">{{ provider.code }}</span>
                <template v-if="provider.adapter"> · <span class="font-mono" dir="ltr">{{ provider.adapter }}</span></template>
                · {{ t('payments.platform.capabilityCount', { count: provider.capabilities.length }) }}
              </p>
              <p v-if="provider.notes" class="mt-1 max-w-2xl text-caption text-muted">{{ provider.notes }}</p>
            </div>

            <div class="flex flex-wrap gap-2">
              <a
                v-if="provider.docs_url"
                :href="provider.docs_url"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-icon size-8"
                :aria-label="t('payments.platform.docs')"
              >
                <ExternalLink class="size-4" />
              </a>
              <BaseButton v-if="canManage" variant="secondary" size="sm" :icon="Pencil" @click="openProvider(provider)">
                {{ t('action.edit') }}
              </BaseButton>
            </div>
          </div>

          <div class="flex flex-wrap gap-1.5">
            <span
              v-for="capability in provider.capabilities"
              :key="capability"
              class="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-muted"
            >
              {{ capability }}
            </span>
          </div>

          <!-- Coverage -->
          <div>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-ink">{{ t('payments.platform.coverageTitle') }}</h3>
              <BaseButton v-if="canManage" variant="ghost" size="sm" :icon="Plus" @click="openCoverage(provider, null)">
                {{ t('payments.platform.addCoverage') }}
              </BaseButton>
            </div>

            <BaseEmptyState
              v-if="provider.countries.length === 0"
              :icon="Globe"
              :title="t('payments.platform.noCoverageTitle')"
              :description="t('payments.platform.noCoverageBody')"
              class="mt-2"
            />

            <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
              <li
                v-for="coverage in provider.countries"
                :key="coverage.id"
                class="flex flex-wrap items-center gap-3 px-3 py-2 text-caption"
              >
                <span class="font-mono font-semibold text-ink" dir="ltr">{{ coverage.country_code }}</span>
                <span class="text-muted">{{ coverage.settlement_currency }}</span>
                <BaseBadge :tone="coverage.merchant_onboarding ? 'success' : 'neutral'" size="sm">
                  {{ coverage.merchant_onboarding ? t('payments.platform.onboardingOpen') : t('payments.platform.onboardingClosed') }}
                </BaseBadge>
                <BaseBadge :tone="coverage.transaction_capable ? 'info' : 'danger'" size="sm">
                  {{ coverage.transaction_capable ? t('payments.platform.transactionsOn') : t('payments.platform.transactionsOff') }}
                </BaseBadge>
                <span class="flex-1" />
                <template v-if="canManage">
                  <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openCoverage(provider, coverage)" />
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="Trash2"
                    @click="pendingDelete = { kind: 'coverage', label: `${provider.name} ${coverage.country_code}`, providerCode: provider.code, id: coverage.id }"
                  />
                </template>
              </li>
            </ul>
          </div>

          <!-- Methods -->
          <div>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-ink">{{ t('payments.platform.methodsTitle') }}</h3>
              <BaseButton v-if="canManage" variant="ghost" size="sm" :icon="Plus" @click="openLink(provider, null)">
                {{ t('payments.platform.addMethodLink') }}
              </BaseButton>
            </div>

            <BaseEmptyState
              v-if="provider.methods.length === 0"
              :icon="CreditCard"
              :title="t('payments.platform.noMethodsTitle')"
              :description="t('payments.platform.noMethodsBody')"
              class="mt-2"
            />

            <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
              <li
                v-for="method in provider.methods"
                :key="method.id"
                class="flex flex-wrap items-center gap-3 px-3 py-2 text-caption"
              >
                <span class="font-mono font-semibold text-ink" dir="ltr">{{ method.method_code }}</span>
                <span v-if="method.country_code" class="font-mono text-muted" dir="ltr">{{ method.country_code }}</span>
                <span class="font-mono text-muted" dir="ltr">{{ method.source_id }}</span>
                <BaseBadge :tone="method.is_active ? 'success' : 'neutral'" size="sm">
                  {{ method.is_active ? t('payments.platform.active') : t('payments.platform.inactive') }}
                </BaseBadge>
                <span class="flex-1" />
                <template v-if="canManage">
                  <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openLink(provider, method)" />
                  <BaseButton
                    variant="ghost"
                    size="sm"
                    :icon="Trash2"
                    @click="pendingDelete = { kind: 'method-link', label: `${provider.name} ${method.method_code}`, providerCode: provider.code, id: method.id }"
                  />
                </template>
              </li>
            </ul>
          </div>
        </article>
      </section>

      <!-- Methods catalogue -->
      <section v-else-if="tab === 'methods'" class="mt-4 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <p class="max-w-2xl text-sm text-muted">{{ t('payments.platform.methodsHint') }}</p>

          <BaseButton v-if="canManage" :icon="Plus" size="sm" @click="openMethod(null)">
            {{ t('payments.platform.addMethod') }}
          </BaseButton>
        </div>

        <ul class="divide-y divide-line rounded-lg border border-line">
          <li v-for="method in methods" :key="method.id" class="flex flex-wrap items-center gap-3 p-4">
            <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2">
              <CreditCard class="size-4 text-muted" aria-hidden="true" />
            </span>

            <div class="min-w-0 flex-1">
              <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                {{ methodName(method) }}
                <BaseBadge :tone="method.is_active ? 'success' : 'neutral'" size="sm" dot>
                  {{ method.is_active ? t('payments.platform.active') : t('payments.platform.inactive') }}
                </BaseBadge>
                <span class="font-mono text-caption font-normal text-muted" dir="ltr">{{ method.code }}</span>
              </p>
              <p class="mt-0.5 text-caption text-muted">
                {{ method.kind }} · {{ t('payments.platform.providerCount', { count: method.provider_count }) }}
              </p>
            </div>

            <template v-if="canManage">
              <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openMethod(method)" />
              <BaseButton
                variant="ghost"
                size="sm"
                :icon="Trash2"
                @click="pendingDelete = { kind: 'method', label: methodName(method), id: method.id }"
              />
            </template>
          </li>
        </ul>
      </section>

      <!-- Webhook evidence -->
      <section v-else class="mt-4 space-y-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <p class="max-w-2xl text-sm text-muted">{{ t('payments.platform.webhooksHint') }}</p>

          <BaseButton variant="ghost" :icon="RefreshCw" :loading="eventsLoading" @click="loadEvents(eventsMeta.current_page)">
            {{ t('shop.common.retry') }}
          </BaseButton>
        </div>

        <div v-if="eventsLoading" class="space-y-3">
          <BaseSkeleton block height="h-14" />
          <BaseSkeleton block height="h-14" />
        </div>

        <BaseEmptyState
          v-else-if="events.length === 0"
          :icon="Activity"
          :title="t('payments.platform.noEventsTitle')"
          :description="t('payments.platform.noEventsBody')"
        />

        <ul v-else class="divide-y divide-line rounded-lg border border-line">
          <li v-for="event in events" :key="event.id" class="flex flex-wrap items-center gap-3 p-4">
            <span
              class="grid size-9 shrink-0 place-items-center rounded-lg"
              :class="event.signature_valid ? 'bg-success-soft text-success-ink' : 'bg-danger-soft text-danger-ink'"
            >
              <ShieldCheck v-if="event.signature_valid" class="size-4" aria-hidden="true" />
              <XCircle v-else class="size-4" aria-hidden="true" />
            </span>

            <div class="min-w-0 flex-1">
              <p class="text-sm font-semibold text-ink">
                {{ event.provider.name ?? t('payments.platform.unknownProvider') }} · {{ event.event_type ?? event.status }}
              </p>
              <p class="mt-0.5 truncate font-mono text-caption text-muted" dir="ltr">{{ event.event_id }}</p>
            </div>

            <BaseBadge :tone="event.signature_valid ? 'success' : 'danger'" size="sm" dot>
              {{ event.signature_valid ? t('payments.platform.signatureValid') : t('payments.platform.signatureInvalid') }}
            </BaseBadge>
            <span class="text-caption text-muted">
              {{ event.created_at ? formatDateTime(event.created_at) : '' }}
            </span>

            <BaseButton variant="secondary" size="sm" @click="openEvent(event)">
              {{ t('payments.platform.viewEvent') }}
            </BaseButton>
          </li>
        </ul>

        <div v-if="eventsMeta.last_page > 1" class="flex items-center justify-between gap-3">
          <BaseButton
            variant="secondary"
            size="sm"
            :disabled="eventsMeta.current_page <= 1"
            @click="loadEvents(eventsMeta.current_page - 1)"
          >
            {{ t('pagination.previous') }}
          </BaseButton>
          <p class="text-caption text-muted">
            {{ t('pagination.pageOf', { page: eventsMeta.current_page, total: eventsMeta.last_page }) }}
          </p>
          <BaseButton
            variant="secondary"
            size="sm"
            :disabled="eventsMeta.current_page >= eventsMeta.last_page"
            @click="loadEvents(eventsMeta.current_page + 1)"
          >
            {{ t('pagination.next') }}
          </BaseButton>
        </div>
      </section>
    </template>

    <!-- Provider modal -->
    <BaseModal
      :open="providerOpen"
      :title="editingProvider ? t('payments.platform.editProvider') : t('payments.platform.addProvider')"
      size="lg"
      @close="providerOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="providerError" tone="danger">{{ providerError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="providerForm.code"
            :label="t('payments.platform.code')"
            :hint="t('payments.platform.codeHint')"
            :disabled="editingProvider !== null"
            :error="providerFields.code?.[0]"
            required
          />
          <BaseInput v-model="providerForm.name" :label="t('payments.platform.name')" :error="providerFields.name?.[0]" required />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-model="providerForm.status" :label="t('payments.platform.status')" :options="providerStatusOptions" />
          <BaseInput v-model="providerForm.adapter" :label="t('payments.platform.adapter')" :hint="t('payments.platform.adapterHint')" dir="ltr" />
        </div>

        <BaseSwitch
          v-model="providerForm.integration_enabled"
          :label="t('payments.platform.integrationEnabled')"
          :hint="t('payments.platform.integrationEnabledHint')"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="providerForm.docs_url" :label="t('payments.platform.docsUrl')" dir="ltr" :error="providerFields.docs_url?.[0]" />
          <BaseInput v-model="providerForm.webhook_docs_url" :label="t('payments.platform.webhookDocsUrl')" dir="ltr" :error="providerFields.webhook_docs_url?.[0]" />
        </div>

        <BaseInput
          v-model="providerForm.capabilities"
          :label="t('payments.platform.capabilities')"
          :hint="t('payments.platform.capabilitiesHint')"
          dir="ltr"
        />

        <BaseTextarea v-model="providerForm.notes" :label="t('payments.platform.notes')" :rows="3" />
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="providerOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" :disabled="saving" @click="saveProvider">{{ t('action.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Coverage modal -->
    <BaseModal
      :open="coverageOpen"
      :title="editingCoverage ? t('payments.platform.editCoverage') : t('payments.platform.addCoverage')"
      size="lg"
      @close="coverageOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="coverageError" tone="danger">{{ coverageError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="coverageForm.country_code"
            :label="t('payments.platform.country')"
            :options="countryOptions"
            :disabled="editingCoverage !== null"
            @update:model-value="syncCoverageCurrency"
          />
          <BaseInput
            v-model="coverageForm.settlement_currency"
            :label="t('payments.platform.settlementCurrency')"
            dir="ltr"
            :error="coverageFields.settlement_currency?.[0]"
            required
          />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSwitch
            v-model="coverageForm.merchant_onboarding"
            :label="t('payments.platform.merchantOnboarding')"
            :hint="t('payments.platform.merchantOnboardingHint')"
          />
          <BaseSwitch
            v-model="coverageForm.transaction_capable"
            :label="t('payments.platform.transactionCapable')"
            :hint="t('payments.platform.transactionCapableHint')"
          />
        </div>

        <BaseInput v-model="coverageForm.source_url" :label="t('payments.platform.sourceUrl')" dir="ltr" :error="coverageFields.source_url?.[0]" />
        <BaseTextarea v-model="coverageForm.notes" :label="t('payments.platform.notes')" :rows="3" />
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="coverageOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" :disabled="saving" @click="saveCoverage">{{ t('action.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Provider method modal -->
    <BaseModal
      :open="linkOpen"
      :title="editingLink ? t('payments.platform.editMethodLink') : t('payments.platform.addMethodLink')"
      size="lg"
      @close="linkOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="linkError" tone="danger">{{ linkError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="linkForm.method_code"
            :label="t('payments.platform.method')"
            :options="methodOptions"
            :disabled="editingLink !== null"
            :error="linkFields.method_code?.[0]"
          />
          <BaseSelect
            v-model="linkForm.country_code"
            :label="t('payments.platform.countryOptional')"
            :options="[{ value: '', label: t('payments.platform.anyCountry') }, ...countryOptions]"
            :error="linkFields.country_code?.[0]"
          />
        </div>

        <BaseInput
          v-model="linkForm.source_id"
          :label="t('payments.platform.sourceId')"
          :hint="t('payments.platform.sourceIdHint')"
          dir="ltr"
          :error="linkFields.source_id?.[0]"
          required
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="linkForm.priority" type="number" min="0" :label="t('payments.platform.priority')" />
          <BaseSwitch v-model="linkForm.is_active" :label="t('payments.platform.active')" />
        </div>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="linkOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" :disabled="saving" @click="saveLink">{{ t('action.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Method definition modal -->
    <BaseModal
      :open="methodOpen"
      :title="editingMethod ? t('payments.platform.editMethod') : t('payments.platform.addMethod')"
      size="lg"
      @close="methodOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="methodError" tone="danger">{{ methodError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="methodForm.code"
            :label="t('payments.platform.code')"
            :disabled="editingMethod !== null"
            :error="methodFields.code?.[0]"
            required
          />
          <BaseSelect v-model="methodForm.kind" :label="t('payments.platform.kind')" :options="kindOptions" />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="methodForm.name" :label="t('payments.platform.nameEn')" :error="methodFields.name?.[0]" required />
          <BaseInput v-model="methodForm.name_ar" :label="t('payments.platform.nameAr')" :error="methodFields.name_ar?.[0]" required />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="methodForm.description" :label="t('payments.platform.descriptionEn')" :error="methodFields.description?.[0]" required />
          <BaseInput v-model="methodForm.description_ar" :label="t('payments.platform.descriptionAr')" :error="methodFields.description_ar?.[0]" required />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="methodForm.sort_order" type="number" min="0" :label="t('payments.platform.sortOrder')" />
          <BaseSwitch v-model="methodForm.is_active" :label="t('payments.platform.active')" />
        </div>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="methodOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" :disabled="saving" @click="saveMethod">{{ t('action.save') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Delete confirmation -->
    <BaseModal :open="pendingDelete !== null" :title="t('payments.platform.removeTitle')" size="sm" @close="pendingDelete = null">
      <p class="text-sm text-muted">{{ t('payments.platform.removeBody', { name: pendingDelete?.label ?? '' }) }}</p>
      <template #footer>
        <BaseButton variant="secondary" :disabled="deleting" @click="pendingDelete = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" :disabled="deleting" @click="confirmDelete">{{ t('action.delete') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Webhook payload -->
    <BaseModal :open="eventOpen" :title="t('payments.platform.eventTitle')" size="lg" @close="eventOpen = false">
      <div v-if="activeEvent" class="space-y-3">
        <div class="flex flex-wrap items-center gap-2">
          <BaseBadge :tone="activeEvent.signature_valid ? 'success' : 'danger'" dot>
            {{ activeEvent.signature_valid ? t('payments.platform.signatureValid') : t('payments.platform.signatureInvalid') }}
          </BaseBadge>
          <BaseBadge tone="neutral">{{ activeEvent.status }}</BaseBadge>
          <span class="text-caption text-muted">{{ activeEvent.created_at ? formatDateTime(activeEvent.created_at) : '' }}</span>
        </div>

        <dl class="grid gap-2 rounded-lg border border-line bg-surface-2/40 p-3 text-caption sm:grid-cols-2">
          <div>
            <dt class="text-subtle">{{ t('payments.platform.eventId') }}</dt>
            <dd class="font-mono text-ink" dir="ltr">{{ activeEvent.event_id }}</dd>
          </div>
          <div>
            <dt class="text-subtle">{{ t('payments.platform.paymentId') }}</dt>
            <dd class="text-ink" dir="ltr">{{ activeEvent.payment_id ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-subtle">{{ t('payments.platform.tenantId') }}</dt>
            <dd class="text-ink" dir="ltr">{{ activeEvent.tenant_id ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-subtle">{{ t('payments.platform.failureReason') }}</dt>
            <dd class="text-ink">{{ activeEvent.failure_reason ?? '—' }}</dd>
          </div>
        </dl>

        <pre class="max-h-80 overflow-auto rounded-lg border border-line bg-surface-2 p-3 text-caption text-ink" dir="ltr">{{ payloadJson(activeEvent) }}</pre>
      </div>

      <template #footer>
        <BaseButton variant="secondary" @click="eventOpen = false">{{ t('common.close') }}</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
