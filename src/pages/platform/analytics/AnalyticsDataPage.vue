<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import AnalyticsDefinitionNote from '@/components/analytics/AnalyticsDefinitionNote.vue'
import AnalyticsPanel from '@/components/analytics/AnalyticsPanel.vue'
import AnalyticsStateNotice from '@/components/analytics/AnalyticsStateNotice.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { Download, RefreshCw, ShieldAlert } from '@/components/icons'
import { tDynamic, useI18n, type MessageKey } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import {
  downloadAnalyticsArchive,
  fetchAnalyticsControlSettings,
  fetchAnalyticsData,
  fetchAnalyticsOperations,
  requestAnalyticsArchive,
  requestAnalyticsCleanup,
  requestAnalyticsExport,
  requestAnalyticsReset,
} from '@/services/platformAnalyticsService'
import { formatBytes, formatNumber } from '@/utils/format'
import type { AnalyticsControlSettings, AnalyticsOperation } from '@/types/platformAnalytics'

const { t } = useI18n()

const data = ref<Awaited<ReturnType<typeof fetchAnalyticsData>> | null>(null)
const safety = ref<AnalyticsControlSettings['safety'] | null>(null)
const loading = ref(false)
const error = ref<string | null>(null)
const notice = ref<string | null>(null)
const busy = ref('')

const selected = ref<string[]>([])
const from = ref('')
const to = ref('')
const idempotencyKey = ref('')
const resetPhrase = ref('')
const resetConfirmed = ref(false)

let pollTimer: ReturnType<typeof setInterval> | null = null

function newKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `analytics-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

idempotencyKey.value = newKey()

const activeOperations = computed(() =>
  (data.value?.operations ?? []).filter((operation) => ['pending', 'queued', 'running'].includes(operation.status)),
)

function progress(operation: AnalyticsOperation): number {
  if (operation.status === 'completed') return 100
  if (operation.status === 'running') return 50
  if (operation.status === 'failed') return 100
  return 10
}

function failure(caught: unknown): string {
  return caught instanceof ApiError && caught.message
    ? caught.message
    : t('platform.analytics.data.errors.load')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const [overview, settings] = await Promise.all([fetchAnalyticsData(), fetchAnalyticsControlSettings()])
    data.value = overview
    safety.value = settings.safety
  } catch (caught) {
    data.value = null
    safety.value = null
    error.value = failure(caught)
  } finally {
    loading.value = false
  }
}

async function poll(): Promise<void> {
  if (activeOperations.value.length === 0) return
  try {
    const result = await fetchAnalyticsOperations()
    if (data.value) data.value.operations = result.operations
  } catch {
    // Polling is best-effort; the manual refresh remains available.
  }
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer)
    pollTimer = null
  }
}

function startPolling(): void {
  stopPolling()
  pollTimer = setInterval(() => void poll(), 3000)
}

function toggleCategory(category: string, checked: boolean): void {
  selected.value = checked
    ? [...selected.value, category]
    : selected.value.filter((entry) => entry !== category)
}

function payload() {
  return {
    idempotency_key: idempotencyKey.value,
    categories: [...selected.value],
    from: from.value || null,
    to: to.value || null,
  }
}

async function queue(
  key: string,
  request: () => Promise<{ idempotent: boolean }>,
  messageKey: MessageKey,
): Promise<void> {
  busy.value = key
  error.value = null
  notice.value = null
  try {
    const result = await request()
    notice.value = result.idempotent
      ? t('platform.analytics.data.idempotent')
      : t(messageKey)
    idempotencyKey.value = newKey()
    await load()
    startPolling()
  } catch (caught) {
    error.value = failure(caught)
  } finally {
    busy.value = ''
  }
}

function cleanup(): Promise<void> {
  return queue('cleanup', () => requestAnalyticsCleanup(payload()), 'platform.analytics.data.queued.cleanup')
}

function exportData(): Promise<void> {
  return queue('export', () => requestAnalyticsExport(payload()), 'platform.analytics.data.queued.export')
}

function archive(): Promise<void> {
  return queue('archive', () => requestAnalyticsArchive(payload()), 'platform.analytics.data.queued.archive')
}

async function reset(): Promise<void> {
  if (resetPhrase.value !== safety.value?.reset_phrase || !resetConfirmed.value) {
    error.value = t('platform.analytics.data.resetInvalid')
    return
  }
  await queue('reset', () => requestAnalyticsReset({
    ...payload(),
    confirmation: resetPhrase.value,
    confirm: true,
  }), 'platform.analytics.data.queued.reset')
}

async function download(archive: NonNullable<typeof data.value>['archives'][number]): Promise<void> {
  busy.value = `download:${archive.id}`
  error.value = null
  try {
    const { blob, filename } = await downloadAnalyticsArchive(archive)
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  } catch (caught) {
    error.value = failure(caught)
  } finally {
    busy.value = ''
  }
}

onMounted(() => {
  void load().then(startPolling)
})
onBeforeUnmount(stopPolling)
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('pageTitle.platformAnalyticsData')" :description="t('platform.analytics.data.description')">
      <template #actions>
        <BaseButton variant="secondary" size="sm" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('platform.analytics.shared.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <AnalyticsStateNotice :state="data?.control.state" />
    <BaseAlert v-if="error" tone="danger" :title="t('platform.analytics.shared.error')">{{ error }}</BaseAlert>
    <BaseAlert v-if="notice" tone="success">{{ notice }}</BaseAlert>

    <template v-if="data">
      <AnalyticsPanel :title="t('platform.analytics.data.storageTitle')">
        <div class="grid gap-4 sm:grid-cols-3">
          <div class="rounded-xl bg-slate-50 p-4">
            <p class="text-xs text-slate-500">{{ t('platform.analytics.data.totalRows') }}</p>
            <p class="mt-1 text-lg font-semibold tabular-nums text-slate-900">{{ formatNumber(data.storage.total_rows) }}</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-4">
            <p class="text-xs text-slate-500">{{ t('platform.analytics.data.bytes') }}</p>
            <p class="mt-1 text-lg font-semibold tabular-nums text-slate-900">{{ formatBytes(data.storage.bytes) }}</p>
          </div>
          <div class="rounded-xl bg-slate-50 p-4">
            <p class="text-xs text-slate-500">{{ t('platform.analytics.data.generatedAt') }}</p>
            <p class="mt-1 text-sm font-semibold text-slate-900">{{ data.storage.generated_at }}</p>
          </div>
        </div>
        <div class="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <div v-for="(count, category) in data.storage.categories" :key="category" class="flex justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2 text-sm">
            <span class="text-muted">{{ tDynamic('platform.analytics.category', category) }}</span>
            <span class="font-semibold tabular-nums text-ink">{{ formatNumber(count) }}</span>
          </div>
        </div>
        <div class="mt-4">
          <AnalyticsDefinitionNote :text="data.storage.byte_estimate_note" />
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.data.actionsTitle')" :subtitle="t('platform.analytics.data.actionsHint')">
        <div class="space-y-5">
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.data.from') }}</span>
              <input v-model="from" type="date" class="input-control" />
            </label>
            <label class="space-y-1.5">
              <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.data.to') }}</span>
              <input v-model="to" type="date" class="input-control" />
            </label>
          </div>

          <label class="block space-y-1.5">
            <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.data.idempotencyKey') }}</span>
            <input v-model="idempotencyKey" type="text" class="input-control font-mono text-xs" />
            <span class="block text-xs text-muted">{{ t('platform.analytics.data.idempotencyHint') }}</span>
          </label>

          <div>
            <p class="mb-2 text-sm font-medium text-ink">{{ t('platform.analytics.data.categories') }}</p>
            <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <BaseCheckbox
                v-for="category in data.categories"
                :key="category"
                :model-value="selected.includes(category)"
                :label="tDynamic('platform.analytics.category', category)"
                @update:model-value="toggleCategory(category, $event)"
              />
            </div>
          </div>

          <div class="flex flex-wrap gap-2">
            <BaseButton variant="secondary" :loading="busy === 'cleanup'" @click="cleanup">
              {{ t('platform.analytics.data.action.cleanup') }}
            </BaseButton>
            <BaseButton variant="secondary" :loading="busy === 'export'" @click="exportData">
              {{ t('platform.analytics.data.action.export') }}
            </BaseButton>
            <BaseButton variant="secondary" :loading="busy === 'archive'" @click="archive">
              {{ t('platform.analytics.data.action.archive') }}
            </BaseButton>
          </div>

          <div class="rounded-xl border border-danger-border bg-danger-soft p-4">
            <p class="flex items-center gap-2 text-sm font-semibold text-danger-ink">
              <ShieldAlert class="size-4" aria-hidden="true" />
              {{ t('platform.analytics.data.resetTitle') }}
            </p>
            <p class="mt-1 text-xs text-danger-ink">{{ safety?.deletion_scope }}</p>
            <p class="mt-1 text-xs text-danger-ink">{{ safety?.preserved }}</p>
            <div class="mt-3 grid gap-3 sm:grid-cols-2">
              <label class="space-y-1.5">
                <span class="block text-sm font-medium text-ink">{{ t('platform.analytics.data.resetPhrase') }}</span>
                <input v-model="resetPhrase" type="text" class="input-control" :placeholder="safety?.reset_phrase" />
              </label>
            </div>
            <div class="mt-3">
              <BaseCheckbox v-model="resetConfirmed" :label="t('platform.analytics.data.resetConfirm')" />
            </div>
            <div class="mt-3">
              <BaseButton variant="danger" :loading="busy === 'reset'" :disabled="!resetConfirmed" @click="reset">
                {{ t('platform.analytics.data.action.reset') }}
              </BaseButton>
            </div>
          </div>
        </div>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.data.operationsTitle')">
        <div v-if="data.operations.length === 0" class="py-8 text-center text-sm text-muted">
          {{ t('platform.analytics.data.noOperations') }}
        </div>
        <ul v-else class="space-y-3">
          <li v-for="operation in data.operations" :key="operation.id" class="rounded-xl border border-slate-200 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-semibold text-ink">
                {{ tDynamic('platform.analytics.operationType', operation.type) }}
                <span class="font-mono text-xs text-muted">· {{ operation.id }}</span>
              </p>
              <span class="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {{ tDynamic('platform.analytics.operationStatus', operation.status) }}
              </span>
            </div>
            <div class="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-brand-700 transition-[inline-size] duration-500" :style="{ inlineSize: `${progress(operation)}%` }" />
            </div>
            <p class="mt-2 text-xs text-muted">
              {{ t('platform.analytics.data.requestedAt') }}: {{ operation.requested_at ?? '—' }}
              <template v-if="operation.error"> · {{ operation.error }}</template>
            </p>
          </li>
        </ul>
      </AnalyticsPanel>

      <AnalyticsPanel :title="t('platform.analytics.data.archivesTitle')">
        <div v-if="data.archives.length === 0" class="py-8 text-center text-sm text-muted">
          {{ t('platform.analytics.data.noArchives') }}
        </div>
        <ul v-else class="space-y-3">
          <li v-for="archive in data.archives" :key="archive.id" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4">
            <div class="min-w-0">
              <p class="text-sm font-semibold text-ink">{{ archive.id }}</p>
              <p class="mt-0.5 text-xs text-muted">
                {{ formatNumber(archive.record_count) }} {{ t('platform.analytics.shared.records') }} · {{ formatBytes(archive.bytes) }}
                <template v-if="archive.expires_at"> · {{ t('platform.analytics.data.expiresAt') }}: {{ archive.expires_at }}</template>
              </p>
            </div>
            <BaseButton variant="secondary" size="sm" :icon="Download" :loading="busy === `download:${archive.id}`" @click="download(archive)">
              {{ t('platform.analytics.data.download') }}
            </BaseButton>
          </li>
        </ul>
      </AnalyticsPanel>
    </template>
  </div>
</template>

