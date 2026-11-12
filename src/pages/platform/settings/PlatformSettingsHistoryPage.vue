<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { History, RefreshCw, Search } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { fetchSettingsHistory } from '@/services/settingsService'
import type { SettingsHistoryEntry } from '@/types/settings'
import { formatDateTime } from '@/utils/format'

/**
 * Configuration change history.
 *
 * Rows come from the shared audit log, narrowed to settings. The write service
 * redacted secret values before they reached the trail, so this page can show
 * the shape of a change without ever revealing a credential.
 */

const { t } = useI18n()

const changes = ref<SettingsHistoryEntry[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const keyFilter = ref('')
const appliedKey = ref('')
const limit = ref('50')

const activeFilter = computed(() => appliedKey.value.trim())

function actionTone(action: string): 'brand' | 'neutral' | 'danger' {
  if (action === 'created') return 'brand'
  if (action === 'deleted') return 'danger'

  return 'neutral'
}

function nested(payload: Record<string, unknown> | null, key: string): Record<string, unknown> | null {
  const value = payload?.[key]

  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function valueLabel(payload: Record<string, unknown> | null): string {
  if (!payload) return t('platformSettings.history.none')

  const value = payload.value
  const configured = Boolean(payload.configured)
  const hint = payload.secret_hint

  if (value === null && typeof hint === 'string') {
    return t('platformSettings.history.secretValue', { hint })
  }

  if (value === null) {
    return configured ? t('platformSettings.history.configured') : t('platformSettings.history.none')
  }

  if (typeof value === 'boolean') {
    return value ? t('common.yes') : t('common.no')
  }

  if (Array.isArray(value)) {
    return value.length === 0 ? t('common.none') : value.join(', ')
  }

  return String(value)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null
  appliedKey.value = keyFilter.value.trim()

  try {
    changes.value = await fetchSettingsHistory(Number(limit.value), appliedKey.value || undefined)
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

function applyFilter(): void {
  void load()
}

function clearFilter(): void {
  keyFilter.value = ''
  void load()
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      :title="t('platformSettings.sections.history')"
      :description="t('platformSettings.section.history.description')"
    >
      <template #actions>
        <BaseButton variant="ghost" :disabled="loading" @click="load">
          <RefreshCw class="size-4" aria-hidden="true" />
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" :title="t('error.title')">
      {{ loadError }}
    </BaseAlert>

    <BaseCard flush>
      <div class="flex flex-wrap items-end gap-3 border-b border-line p-4">
        <div class="min-w-0 flex-1 sm:max-w-sm">
          <BaseInput
            v-model="keyFilter"
            type="search"
            :label="t('platformSettings.history.filterLabel')"
            :placeholder="t('platformSettings.history.filterPlaceholder')"
            @keyup.enter="applyFilter"
          >
            <template #prefix>
              <Search class="size-4" aria-hidden="true" />
            </template>
          </BaseInput>
        </div>

        <BaseSelect
          v-model="limit"
          :label="t('platformSettings.history.limitLabel')"
          :options="[
            { value: '25', label: '25' },
            { value: '50', label: '50' },
            { value: '100', label: '100' },
            { value: '200', label: '200' },
          ]"
          @update:model-value="applyFilter"
        />

        <BaseButton variant="secondary" @click="applyFilter">
          {{ t('action.apply') }}
        </BaseButton>
        <BaseButton v-if="activeFilter" variant="ghost" @click="clearFilter">
          {{ t('action.clear') }}
        </BaseButton>
      </div>

      <div v-if="loading" class="divide-y divide-line">
        <div v-for="index in 5" :key="index" class="space-y-2 p-4">
          <BaseSkeleton block height="h-4" class="w-56" />
          <BaseSkeleton block height="h-3" class="w-80" />
        </div>
      </div>

      <div v-else-if="changes.length === 0" class="flex flex-col items-center gap-2 px-5 py-12 text-center">
        <History class="size-8 text-subtle" aria-hidden="true" />
        <p class="text-sm font-medium text-ink">{{ t('platformSettings.history.emptyTitle') }}</p>
        <p class="text-small text-muted">
          {{ activeFilter ? t('platformSettings.history.emptyFiltered') : t('platformSettings.history.emptyBody') }}
        </p>
      </div>

      <ul v-else class="divide-y divide-line">
        <li v-for="change in changes" :key="change.id" class="p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <code class="rounded bg-surface-2 px-1.5 py-0.5 text-caption text-ink">
                  {{ change.key ?? '—' }}
                </code>
                <BaseBadge :tone="actionTone(change.action)" size="sm">
                  {{ change.action_label }}
                </BaseBadge>
                <BaseBadge v-if="change.category" tone="neutral" size="sm">
                  {{ change.category }}
                </BaseBadge>
              </div>
              <p class="mt-1.5 text-small text-muted">
                <span class="font-medium text-ink">{{ valueLabel(nested(change.old_values, 'old')) }}</span>
                <span class="mx-1.5 text-subtle">→</span>
                <span class="font-medium text-ink">{{ valueLabel(nested(change.new_values, 'new')) }}</span>
              </p>
            </div>

            <div class="text-end text-caption text-subtle">
              <p>{{ formatDateTime(change.created_at) }}</p>
              <p class="mt-0.5">
                {{ change.actor?.name ?? t('platformSettings.history.system') }}
              </p>
            </div>
          </div>
        </li>
      </ul>
    </BaseCard>
  </div>
</template>
