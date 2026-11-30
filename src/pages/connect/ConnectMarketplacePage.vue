<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertTriangle, BookOpen, Compass, HeartPulse, RefreshCw, Search, Wrench } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import StatCard from '@/components/ui/StatCard.vue'
import ConnectProviderCard from '@/components/connect/ConnectProviderCard.vue'
import ConnectSetupChecklist from '@/components/connect/ConnectSetupChecklist.vue'
import {
  dismissConnectSetup,
  fetchConnectCatalogue,
  restoreConnectSetup,
} from '@/services/connectService'
import { localized } from '@/utils/connect'
import type { ConnectCatalogue, ConnectProvider } from '@/types/connect'

/**
 * Dukavo Connect marketplace.
 *
 * Every provider the installation declares is listed, whether or not it can be
 * connected yet. Availability and live state come from the server: a provider
 * awaiting platform configuration or provider approval says so in plain words
 * instead of offering a button that cannot work.
 */
const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations.manage'))

const loading = ref(true)
const loadError = ref<string | null>(null)
const catalogue = ref<ConnectCatalogue | null>(null)
const search = ref('')
const category = ref('')
const setupBusy = ref(false)

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

const arabic = computed(() => locale.value === 'ar')

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    catalogue.value = await fetchConnectCatalogue()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

const providers = computed<ConnectProvider[]>(() => catalogue.value?.providers ?? [])

const filtered = computed<ConnectProvider[]>(() => {
  const term = search.value.trim().toLowerCase()

  return providers.value.filter((provider) => {
    if (category.value !== '' && provider.category !== category.value) {
      return false
    }

    if (term === '') {
      return true
    }

    const haystack = [
      provider.name,
      provider.name_ar,
      provider.summary,
      provider.summary_ar,
      provider.category_label,
      ...provider.capabilities.flatMap((capability) => [capability.label, capability.label_ar]),
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(term)
  })
})

const categories = computed(() => catalogue.value?.categories ?? [])

function categoryLabel(entry: { label: string; label_ar: string }): string {
  return localized(entry.label, entry.label_ar, arabic.value)
}

const health = computed(() => catalogue.value?.health ?? null)
const setup = computed(() => catalogue.value?.setup ?? null)

function clearFilters(): void {
  search.value = ''
  category.value = ''
}

async function dismissSetup(): Promise<void> {
  if (setupBusy.value) return
  setupBusy.value = true

  try {
    const next = await dismissConnectSetup()
    if (catalogue.value) catalogue.value.setup = next
    toast.success(t('connect.setup.dismissed'))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    setupBusy.value = false
  }
}

async function restoreSetup(): Promise<void> {
  if (setupBusy.value) return
  setupBusy.value = true

  try {
    const next = await restoreConnectSetup()
    if (catalogue.value) catalogue.value.setup = next
    toast.success(t('connect.setup.restored'))
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    setupBusy.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.title')" :description="t('connect.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="BookOpen" :to="{ name: 'connect.guides' }">
          {{ t('connect.guides') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="HeartPulse" :to="{ name: 'connect.health' }">
          {{ t('connect.health') }}
        </BaseButton>
        <BaseButton variant="secondary" :icon="Wrench" :to="{ name: 'connect.connections' }">
          {{ t('connect.connections') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-4">
      <BaseSkeleton block height="h-40" />
      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <BaseSkeleton v-for="index in 6" :key="index" block height="h-52" />
      </div>
    </div>

    <template v-else-if="catalogue">
      <ConnectSetupChecklist
        v-if="setup && !setup.dismissed"
        :setup="setup"
        :can-manage="canManage"
        class="mt-4"
        @dismiss="dismissSetup"
      />

      <div
        v-else-if="setup && canManage"
        class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3"
      >
        <p class="text-sm text-muted">{{ t('connect.setup.hidden') }}</p>
        <BaseButton variant="ghost" size="sm" :loading="setupBusy" @click="restoreSetup">
          {{ t('connect.setup.show') }}
        </BaseButton>
      </div>

      <div class="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard
          :label="t('connect.summary.providers')"
          :value="String(providers.length)"
          :icon="Compass"
        />
        <StatCard
          :label="t('connect.summary.connected')"
          :value="String(health?.total ?? 0)"
          :icon="HeartPulse"
        />
        <StatCard
          :label="t('connect.summary.attention')"
          :value="String(health?.needs_attention ?? 0)"
          :icon="AlertTriangle"
        />
      </div>

      <BaseAlert
        v-if="health && health.needs_attention > 0"
        tone="warning"
        class="mt-4"
        :title="t('connect.health.attentionTitle')"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span>
            {{ t('connect.health.attentionBody', { count: health.needs_attention }) }}
          </span>
          <BaseButton variant="secondary" size="sm" :to="{ name: 'connect.health' }">
            {{ t('connect.health.open') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="w-full sm:max-w-xs">
          <BaseInput
            v-model="search"
            type="search"
            :placeholder="t('connect.searchPlaceholder')"
            :aria-label="t('connect.searchPlaceholder')"
          >
            <template #prefix>
              <Search class="size-4" aria-hidden="true" />
            </template>
          </BaseInput>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            class="rounded-full border px-3 py-1.5 text-sm font-medium transition"
            :class="
              category === ''
                ? 'border-brand-700 bg-brand-soft text-brand-ink'
                : 'border-line bg-surface text-muted hover:text-ink'
            "
            @click="category = ''"
          >
            {{ t('connect.allCategories') }}
          </button>
          <button
            v-for="entry in categories"
            :key="entry.key"
            type="button"
            class="rounded-full border px-3 py-1.5 text-sm font-medium transition"
            :class="
              category === entry.key
                ? 'border-brand-700 bg-brand-soft text-brand-ink'
                : 'border-line bg-surface text-muted hover:text-ink'
            "
            @click="category = entry.key"
          >
            {{ categoryLabel(entry) }}
            <span class="ms-1 text-caption tabular-nums opacity-70">{{ entry.count }}</span>
          </button>
        </div>
      </div>

      <div v-if="filtered.length === 0" class="mt-4 surface">
        <BaseEmptyState
          :icon="Compass"
          :title="t('connect.noResults')"
          :description="t('connect.noResultsBody')"
        >
          <template #action>
            <BaseButton variant="secondary" @click="clearFilters">
              {{ t('connect.clearFilters') }}
            </BaseButton>
          </template>
        </BaseEmptyState>
      </div>

      <div v-else class="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <ConnectProviderCard
          v-for="provider in filtered"
          :key="provider.key"
          :provider="provider"
        />
      </div>
    </template>
  </div>
</template>
