<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { History, RefreshCw, Search } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { historyActionTone, visibleHistoryMetadata } from '@/lib/platformInfrastructure'
import { fetchInfrastructureHistory } from '@/services/platformInfrastructureService'
import type { InfrastructureHistoryEntry } from '@/types/infrastructure'
import { formatDateTime } from '@/utils/format'

/**
 * Configuration history for the integration centre.
 *
 * Both the change list and the audit excerpt are read-only. Metadata is passed
 * through a key filter before it reaches the template so a verbose backend
 * response cannot put a credential on screen.
 */

const { t } = useI18n()

const changes = ref<InfrastructureHistoryEntry[]>([])
const audit = ref<Array<Record<string, unknown>>>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const limit = ref('50')
const query = ref('')

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return changes.value

  return changes.value.filter((entry) =>
    [entry.provider_name, entry.action, entry.actor, entry.summary, entry.type]
      .some((value) => typeof value === 'string' && value.toLowerCase().includes(needle)),
  )
})

function metadata(entry: InfrastructureHistoryEntry): Array<[string, string]> {
  return visibleHistoryMetadata(entry.metadata)
}

function auditText(row: Record<string, unknown>, key: string): string {
  const value = row[key]
  return value === null || value === undefined || typeof value === 'object' ? '—' : String(value)
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const result = await fetchInfrastructureHistory(Number(limit.value) || 50)
    changes.value = result.changes
    audit.value = result.audit
  } catch (caught) {
    loadError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('pageTitle.infrastructure.history')" :description="t('infrastructure.history.description')">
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
        <div class="min-w-0 flex-1 sm:max-w-xs">
          <BaseInput
            v-model="query"
            type="search"
            :label="t('infrastructure.history.filterLabel')"
            :placeholder="t('infrastructure.history.filterPlaceholder')"
          />
        </div>
        <BaseSelect
          v-model="limit"
          :label="t('infrastructure.history.limit')"
          :options="[
            { value: '25', label: '25' },
            { value: '50', label: '50' },
            { value: '100', label: '100' },
          ]"
          @update:model-value="load"
        />
      </div>

      <div v-if="loading" class="space-y-3 p-5">
        <BaseSkeleton v-for="index in 4" :key="index" block height="h-12" />
      </div>

      <BaseEmptyState
        v-else-if="filtered.length === 0"
        compact
        :title="t('infrastructure.history.emptyTitle')"
        :description="t('infrastructure.history.emptyBody')"
        :icon="History"
      />

      <ul v-else class="divide-y divide-line">
        <li v-for="entry in filtered" :key="entry.id" class="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto]">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <p class="text-sm font-medium text-ink">
                {{ entry.provider_name || t('infrastructure.history.systemActor') }}
              </p>
              <BaseBadge :tone="historyActionTone(entry.action)" size="sm">
                {{ entry.action }}
              </BaseBadge>
              <BaseBadge v-if="entry.type" tone="neutral" size="sm">{{ entry.type }}</BaseBadge>
            </div>
            <p v-if="entry.summary" class="mt-1 text-small text-muted">{{ entry.summary }}</p>
            <dl v-if="metadata(entry).length > 0" class="mt-2 grid gap-1 text-caption">
              <div v-for="[key, value] in metadata(entry)" :key="key" class="flex justify-between gap-3">
                <dt class="capitalize text-subtle">{{ key }}</dt>
                <dd class="truncate text-muted">{{ value }}</dd>
              </div>
            </dl>
          </div>
          <div class="text-caption text-subtle sm:text-end">
            <p>{{ entry.actor || t('infrastructure.history.systemActor') }}</p>
            <p>{{ entry.created_at ? formatDateTime(entry.created_at) : '—' }}</p>
          </div>
        </li>
      </ul>
    </BaseCard>

    <BaseCard flush>
      <template #header>
        <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
          <Search class="size-4 text-muted" aria-hidden="true" />
          {{ t('infrastructure.history.auditTitle') }}
        </h2>
      </template>

      <ul v-if="audit.length > 0" class="divide-y divide-line">
        <li v-for="(row, index) in audit" :key="index" class="grid gap-2 px-5 py-3 text-small sm:grid-cols-3">
          <span class="font-medium text-ink">{{ auditText(row, 'event') !== '—' ? auditText(row, 'event') : auditText(row, 'action') }}</span>
          <span class="text-muted">{{ auditText(row, 'actor') }}</span>
          <span class="text-caption text-subtle sm:text-end">{{ auditText(row, 'created_at') }}</span>
        </li>
      </ul>
      <BaseEmptyState
        v-else
        compact
        :title="t('infrastructure.history.auditEmptyTitle')"
        :description="t('infrastructure.history.auditEmptyBody')"
        :icon="History"
      />
    </BaseCard>
  </div>
</template>
