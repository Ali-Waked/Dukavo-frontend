<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { CreditCard, ExternalLink, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/lib/axiosClient'
import { fetchPlatformPaymentProviders } from '@/services/platformPaymentService'
import type { PlatformPaymentProvider } from '@/types/payments'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { formatDateTime } from '@/utils/format'

/**
 * Payments, as a summary of the platform catalogue.
 *
 * Countries, providers, methods, adapters and coverage are administered on the
 * Payment Catalogue screen. Reading a credential is impossible from either
 * surface; merchant connections stay inside the merchant workspace. This page
 * reports availability and sends the operator to the screen that owns it.
 */

const { t } = useI18n()
const { store: auth } = useAuth()

const providers = ref<PlatformPaymentProvider[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)

const canManage = computed(() => auth.can('platform_payments.view'))

const enabledCount = computed(
  () => providers.value.filter((provider) => provider.integration_enabled).length,
)

const liveCount = computed(
  () => providers.value.filter((provider) => provider.status === 'active').length,
)

const methodCount = computed(
  () => providers.value.reduce((total, provider) => total + provider.methods.length, 0),
)

const countryCount = computed(() => {
  const codes = new Set<string>()

  for (const provider of providers.value) {
    for (const coverage of provider.countries) {
      codes.add(coverage.country_code)
    }
  }

  return codes.size
})

function statusTone(provider: PlatformPaymentProvider): BadgeTone {
  if (provider.status === 'active') return 'success'
  if (provider.status === 'pending') return 'warning'

  return 'neutral'
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    providers.value = await fetchPlatformPaymentProviders()
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.payments')"
      :description="t('platformSettings.section.payments.description')"
    >
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert tone="info" :title="t('platformSettings.payments.ownerTitle')">
      {{ t('platformSettings.payments.ownerBody') }}
    </BaseAlert>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <BaseCard v-if="!canManage">
      <p class="text-sm text-muted">{{ t('platformSettings.payments.noAccess') }}</p>
    </BaseCard>

    <template v-else>
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BaseCard>
          <p class="text-caption font-medium tracking-wide text-muted uppercase">
            {{ t('platformSettings.payments.providersCount') }}
          </p>
          <p class="mt-2 text-h1 font-semibold text-ink">
            {{ enabledCount }}
            <span class="text-body font-normal text-muted">/ {{ providers.length }}</span>
          </p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.payments.providersHint') }}</p>
        </BaseCard>
        <BaseCard>
          <p class="text-caption font-medium tracking-wide text-muted uppercase">
            {{ t('platformSettings.payments.liveCount') }}
          </p>
          <p class="mt-2 text-h1 font-semibold text-ink">{{ liveCount }}</p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.payments.liveHint') }}</p>
        </BaseCard>
        <BaseCard>
          <p class="text-caption font-medium tracking-wide text-muted uppercase">
            {{ t('platformSettings.payments.methodsCount') }}
          </p>
          <p class="mt-2 text-h1 font-semibold text-ink">{{ methodCount }}</p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.payments.methodsHint') }}</p>
        </BaseCard>
        <BaseCard>
          <p class="text-caption font-medium tracking-wide text-muted uppercase">
            {{ t('platformSettings.payments.countriesCount') }}
          </p>
          <p class="mt-2 text-h1 font-semibold text-ink">{{ countryCount }}</p>
          <p class="mt-1 text-caption text-muted">{{ t('platformSettings.payments.countriesHint') }}</p>
        </BaseCard>
      </div>

      <div v-if="loading" class="surface divide-y divide-line">
        <div v-for="index in 5" :key="index" class="flex items-center justify-between gap-6 p-5">
          <BaseSkeleton block height="h-4" class="w-40" />
          <BaseSkeleton block height="h-6" class="w-24" />
        </div>
      </div>

      <BaseCard v-else flush>
        <template #header>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-sm font-semibold text-ink">{{ t('platformSettings.payments.providerList') }}</h2>
            <RouterLink
              to="/platform/payments"
              class="inline-flex items-center gap-1 text-sm font-medium text-brand-ink hover:underline"
            >
              {{ t('platformSettings.payments.openCatalogue') }}
              <ExternalLink class="size-3.5" aria-hidden="true" />
            </RouterLink>
          </div>
        </template>

        <ul v-if="providers.length > 0" class="divide-y divide-line">
          <li
            v-for="provider in providers"
            :key="provider.id"
            class="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
          >
            <div class="min-w-0">
              <p class="flex items-center gap-2 text-sm font-medium text-ink">
                <CreditCard class="size-4 text-muted" aria-hidden="true" />
                {{ provider.name }}
              </p>
              <p class="font-mono text-caption text-subtle">{{ provider.code }}</p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <BaseBadge :tone="statusTone(provider)" size="sm" dot>
                {{ provider.status_label }}
              </BaseBadge>
              <BaseBadge :tone="provider.integration_enabled ? 'brand' : 'neutral'" size="sm">
                {{
                  provider.integration_enabled
                    ? t('platformSettings.payments.integrationOn')
                    : t('platformSettings.payments.integrationOff')
                }}
              </BaseBadge>
              <span v-if="provider.last_verified_at" class="text-caption text-subtle">
                {{ formatDateTime(provider.last_verified_at) }}
              </span>
            </div>
          </li>
        </ul>

        <p v-else class="px-5 py-8 text-center text-sm text-muted">
          {{ t('platformSettings.payments.empty') }}
        </p>
      </BaseCard>
    </template>
  </div>
</template>
