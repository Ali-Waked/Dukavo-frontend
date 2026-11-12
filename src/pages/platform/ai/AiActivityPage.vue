<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Activity, Filter, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchAiActivityLogs, fetchAiErrorCategories } from '@/services/aiAdminService'
import type { AiActivityLog, AiErrorCategoryInfo } from '@/types/aiAdmin'
import { formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform AI activity log.
 *
 * One row per provider attempt — including retries and failovers — with the
 * error category, latency, token count and correlation id that tie a logical
 * request's hops together. Prompts and model answers are deliberately not
 * here: this is telemetry, not transcript.
 */

const { t } = useI18n()
const toast = useToast()

const loading = ref(true)
const loadError = ref<string | null>(null)

const logs = ref<AiActivityLog[]>([])
/** Matches the pagination footer's prop shape; kept initialised so the footer always renders. */
type ActivityPageMeta = {
  current_page: number
  last_page: number
  from: number | null
  to: number | null
  total: number
}

const meta = ref<ActivityPageMeta>({ current_page: 1, last_page: 1, from: null, to: null, total: 0 })
const categories = ref<AiErrorCategoryInfo[]>([])

const showFilters = ref(false)
const detailOpen = ref(false)
const activeLog = ref<AiActivityLog | null>(null)

const filters = reactive({
  provider: '',
  task: '',
  feature: '',
  status: '' as '' | 'succeeded' | 'failed',
  error_category: '',
  correlation_id: '',
  tenant_id: '',
  user_id: '',
  cache_hit: '' as '' | 'true' | 'false',
  from: '',
  until: '',
})

const statusOptions = computed(() => [
  { value: 'succeeded', label: t('aiAdmin.activity.statusSucceeded') },
  { value: 'failed', label: t('aiAdmin.activity.statusFailed') },
])

const categoryOptions = computed(() => [
  { value: '', label: t('common.all') },
  ...categories.value.map((category) => ({ value: category.value, label: t(`aiAdmin.errorCategory.${category.value}`) })),
])

const cacheOptions = computed(() => [
  { value: 'true', label: t('aiAdmin.activity.cacheHitOnly') },
  { value: 'false', label: t('aiAdmin.activity.cacheMissOnly') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(page = 1): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const result = await fetchAiActivityLogs(
      {
        provider: filters.provider.trim() || undefined,
        task: filters.task.trim() || undefined,
        feature: filters.feature.trim() || undefined,
        status: filters.status || undefined,
        error_category: filters.error_category || undefined,
        correlation_id: filters.correlation_id.trim() || undefined,
        tenant_id: filters.tenant_id.trim() === '' ? undefined : Number(filters.tenant_id),
        user_id: filters.user_id.trim() === '' ? undefined : Number(filters.user_id),
        cache_hit: filters.cache_hit === '' ? undefined : filters.cache_hit === 'true',
        from: filters.from || undefined,
        until: filters.until || undefined,
      },
      page,
    )

    logs.value = result.data
    meta.value = result.meta
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function applyFilters(): void {
  void load(1)
}

function clearFilters(): void {
  filters.provider = ''
  filters.task = ''
  filters.feature = ''
  filters.status = ''
  filters.error_category = ''
  filters.correlation_id = ''
  filters.tenant_id = ''
  filters.user_id = ''
  filters.cache_hit = ''
  filters.from = ''
  filters.until = ''
  void load(1)
}

function openDetail(log: AiActivityLog): void {
  activeLog.value = log
  detailOpen.value = true
}

async function loadCategories(): Promise<void> {
  try {
    categories.value = await fetchAiErrorCategories()
  } catch {
    // The filter still works with a free-form category; the legend is cosmetic.
  }
}

onMounted(() => {
  void load()
  void loadCategories()
})
</script>

<template>
  <div>
    <PageHeader :title="t('aiAdmin.activity.title')" :description="t('aiAdmin.activity.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="Filter" @click="showFilters = !showFilters">
          {{ showFilters ? t('aiAdmin.activity.hideFilters') : t('aiAdmin.activity.showFilters') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load(meta.current_page)">
          {{ t('shop.common.retry') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mb-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mb-4">
      {{ t('aiAdmin.activity.hint') }}
    </BaseAlert>

    <section v-if="showFilters" class="surface mb-4 p-4">
      <form class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" @submit.prevent="applyFilters">
        <BaseInput v-model="filters.provider" :label="t('aiAdmin.activity.providerLabel')" placeholder="gemini" />
        <BaseInput v-model="filters.task" :label="t('aiAdmin.activity.taskLabel')" placeholder="reply_draft" />
        <BaseInput v-model="filters.feature" :label="t('aiAdmin.activity.featureLabel')" placeholder="reply" />
        <BaseInput v-model="filters.correlation_id" :label="t('aiAdmin.activity.correlationLabel')" />
        <BaseSelect v-model="filters.status" :options="[{ value: '', label: t('common.all') }, ...statusOptions]" :label="t('common.status')" />
        <BaseSelect v-model="filters.error_category" :options="categoryOptions" :label="t('aiAdmin.activity.errorCategoryLabel')" />
        <BaseSelect v-model="filters.cache_hit" :options="[{ value: '', label: t('common.all') }, ...cacheOptions]" :label="t('aiAdmin.activity.cacheLabel')" />
        <BaseInput v-model="filters.tenant_id" type="number" min="1" :label="t('aiAdmin.activity.tenantLabel')" />
        <BaseInput v-model="filters.user_id" type="number" min="1" :label="t('aiAdmin.activity.userLabel')" />
        <BaseInput v-model="filters.from" type="date" :label="t('aiAdmin.activity.fromLabel')" />
        <BaseInput v-model="filters.until" type="date" :label="t('aiAdmin.activity.untilLabel')" />
        <div class="flex items-end gap-2">
          <BaseButton type="submit" :icon="Filter">{{ t('action.apply') }}</BaseButton>
          <BaseButton variant="ghost" @click="clearFilters">{{ t('common.clear') }}</BaseButton>
        </div>
      </form>
    </section>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <template v-else>
      <div v-if="logs.length === 0" class="surface">
        <BaseEmptyState
          :icon="Activity"
          :title="t('aiAdmin.activity.emptyTitle')"
          :description="t('aiAdmin.activity.emptyBody')"
        />
      </div>

      <div v-else class="overflow-hidden rounded-lg border border-line">
        <div class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead class="bg-surface-2 text-start text-caption text-muted">
              <tr>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.when') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.taskColumn') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.providerColumn') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('common.status') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.duration') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.tokens') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold">{{ t('aiAdmin.activity.attemptColumn') }}</th>
                <th scope="col" class="px-4 py-3 text-start font-semibold"><span class="sr-only">{{ t('common.actions') }}</span></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-line">
              <tr v-for="log in logs" :key="log.id" class="bg-surface hover:bg-surface-2">
                <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                  {{ formatDateTime(log.created_at) }}
                </td>
                <td class="px-4 py-3">
                  <p class="font-mono text-caption text-ink" dir="ltr">{{ log.task ?? '—' }}</p>
                  <p v-if="log.feature" class="text-caption text-muted">{{ log.feature }}</p>
                </td>
                <td class="px-4 py-3">
                  <p class="text-caption text-ink">{{ log.provider ?? '—' }}</p>
                  <p v-if="log.model" class="font-mono text-caption text-muted" dir="ltr">{{ log.model }}</p>
                </td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <BaseBadge :tone="log.status === 'succeeded' ? 'success' : 'danger'" dot>
                      {{ log.status === 'succeeded' ? t('aiAdmin.activity.statusSucceeded') : t('aiAdmin.activity.statusFailed') }}
                    </BaseBadge>
                    <BaseBadge v-if="log.error_category" tone="warning">
                      {{ t(`aiAdmin.errorCategory.${log.error_category}`) }}
                    </BaseBadge>
                    <BaseBadge v-if="log.cache_hit" tone="info">{{ t('aiAdmin.activity.cacheHit') }}</BaseBadge>
                  </div>
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">{{ formatNumber(log.duration_ms) }} ms</td>
                <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                  {{ formatNumber((log.input_tokens ?? 0) + (log.output_tokens ?? 0)) }}
                </td>
                <td class="whitespace-nowrap px-4 py-3 text-caption text-muted">
                  {{ t('aiAdmin.activity.attemptValue', { attempt: log.attempt, fallbacks: log.fallback_attempts }) }}
                </td>
                <td class="px-4 py-3 text-end">
                  <BaseButton variant="ghost" size="sm" @click="openDetail(log)">
                    {{ t('aiAdmin.activity.view') }}
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <BasePagination :meta="meta" :disabled="loading" @change="load" />
      </div>
    </template>

    <!-- Attempt detail -->
    <BaseModal
      v-if="activeLog"
      :open="detailOpen"
      :title="t('aiAdmin.activity.detailTitle')"
      :description="formatDateTime(activeLog.created_at)"
      size="lg"
      @close="detailOpen = false"
    >
      <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.correlationLabel') }}</dt>
          <dd class="font-mono text-sm text-ink" dir="ltr">{{ activeLog.correlation_id ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.taskColumn') }}</dt>
          <dd class="font-mono text-sm text-ink" dir="ltr">{{ activeLog.task ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.featureLabel') }}</dt>
          <dd class="text-sm text-ink">{{ activeLog.feature ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.providerColumn') }}</dt>
          <dd class="text-sm text-ink">{{ activeLog.provider ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.modelLabel') }}</dt>
          <dd class="font-mono text-sm text-ink" dir="ltr">{{ activeLog.model ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('common.status') }}</dt>
          <dd>
            <BaseBadge :tone="activeLog.status === 'succeeded' ? 'success' : 'danger'" dot>
              {{ activeLog.status === 'succeeded' ? t('aiAdmin.activity.statusSucceeded') : t('aiAdmin.activity.statusFailed') }}
            </BaseBadge>
          </dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.errorCategoryLabel') }}</dt>
          <dd class="text-sm text-ink">
            {{ activeLog.error_category ? t(`aiAdmin.errorCategory.${activeLog.error_category}`) : '—' }}
          </dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.httpStatus') }}</dt>
          <dd class="text-sm text-ink">{{ activeLog.http_status ?? '—' }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.attemptValue', { attempt: activeLog.attempt, fallbacks: activeLog.fallback_attempts }) }}</dt>
          <dd />
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.duration') }}</dt>
          <dd class="text-sm text-ink">{{ formatNumber(activeLog.duration_ms) }} ms</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.tokens') }}</dt>
          <dd class="text-sm text-ink">
            {{ t('aiAdmin.activity.tokenSplit', {
              input: formatNumber(activeLog.input_tokens),
              output: formatNumber(activeLog.output_tokens),
            }) }}
          </dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.cacheLabel') }}</dt>
          <dd class="text-sm text-ink">
            {{ activeLog.cache_hit ? t('common.yes') : t('common.no') }}
          </dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.tenantLabel') }}</dt>
          <dd class="text-sm text-ink">{{ activeLog.tenant_id ?? t('aiAdmin.activity.platformTenant') }}</dd>
        </div>
        <div>
          <dt class="text-caption text-muted">{{ t('aiAdmin.activity.userLabel') }}</dt>
          <dd class="text-sm text-ink">{{ activeLog.user_id ?? '—' }}</dd>
        </div>
      </dl>
    </BaseModal>
  </div>
</template>
