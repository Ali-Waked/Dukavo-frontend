<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { fetchSalesAnalytics } from '@/services/aiService'
import type { AiSalesAnalytics } from '@/types/ai'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { Activity, CheckCheck, RefreshCw, Send, Sparkles, TrendingUp } from '@/components/icons'
import { formatNumber } from '@/utils/format'

/**
 * What the sales agent actually did.
 *
 * Every figure is a count of recorded events, not an estimate: suggestions,
 * applied suggestions, submitted proposals, decisions and automatic replies.
 * The block reasons matter as much as the totals — they explain why the agent
 * stayed quiet, which is otherwise invisible in the inbox.
 *
 * Events carry no message bodies or customer identity, so this page can show
 * aggregate performance without exposing a conversation.
 */

const { t, tDynamic } = useI18n()

const days = ref('30')
const data = ref<AiSalesAnalytics | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const windowOptions = computed(() => [
  { value: '7', label: t('ai.salesAnalytics.window.7') },
  { value: '30', label: t('ai.salesAnalytics.window.30') },
  { value: '90', label: t('ai.salesAnalytics.window.90') },
])

const totals = computed(() => data.value?.totals ?? {})
const rates = computed(() => data.value?.rates ?? {
  apply_rate: 0,
  submission_rate: 0,
  approval_rate: 0,
  auto_reply_rate: 0,
})

const headline = computed(() => [
  {
    key: 'suggestion_created',
    label: t('ai.salesAnalytics.suggestions'),
    value: totals.value.suggestion_created ?? 0,
    icon: Sparkles,
    tone: 'text-brand-700',
  },
  {
    key: 'cart_applied',
    label: t('ai.salesAnalytics.applied'),
    value: totals.value.cart_applied ?? 0,
    icon: Activity,
    tone: 'text-info-ink',
  },
  {
    key: 'proposal_submitted',
    label: t('ai.salesAnalytics.submitted'),
    value: totals.value.proposal_submitted ?? 0,
    icon: Send,
    tone: 'text-warning-ink',
  },
  {
    key: 'proposal_approved',
    label: t('ai.salesAnalytics.approved'),
    value: totals.value.proposal_approved ?? 0,
    icon: CheckCheck,
    tone: 'text-success-ink',
  },
])

const rateCards = computed(() => [
  { label: t('ai.salesAnalytics.applyRate'), value: rates.value.apply_rate },
  { label: t('ai.salesAnalytics.submissionRate'), value: rates.value.submission_rate },
  { label: t('ai.salesAnalytics.approvalRate'), value: rates.value.approval_rate },
  { label: t('ai.salesAnalytics.autoReplyRate'), value: rates.value.auto_reply_rate },
])

function percent(value: number): string {
  return `${Math.round(value * 100)}%`
}

function messageFor(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }

  return t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    data.value = await fetchSalesAnalytics(Number(days.value))
  } catch (caught) {
    error.value = messageFor(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('ai.salesAnalytics.title')" :description="t('ai.salesAnalytics.description')">
      <template #actions>
        <BaseSelect
          v-model="days"
          :options="windowOptions"
          :aria-label="t('ai.salesAnalytics.windowLabel')"
          class="w-40"
          @update:model-value="load"
        />
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="loading" class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <BaseSkeleton v-for="index in 4" :key="index" height="h-24" block />
    </div>

    <template v-else-if="data">
      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="card in headline"
          :key="card.key"
          class="rounded-xl border border-line bg-surface p-4 shadow-sm"
        >
          <div class="flex items-center justify-between gap-2">
            <p class="text-small text-muted">{{ card.label }}</p>
            <component :is="card.icon" class="size-4" :class="card.tone" aria-hidden="true" />
          </div>
          <p class="mt-2 text-h2 font-semibold text-ink tabular-nums">{{ formatNumber(card.value) }}</p>
        </div>
      </section>

      <section class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="rate in rateCards"
          :key="rate.label"
          class="rounded-xl border border-line bg-surface-2 p-4"
        >
          <p class="text-small text-muted">{{ rate.label }}</p>
          <p class="mt-1 flex items-center gap-2 text-h3 font-semibold text-ink tabular-nums">
            <TrendingUp class="size-4 text-muted" aria-hidden="true" />
            {{ percent(rate.value) }}
          </p>
        </div>
      </section>

      <BaseEmptyState
        v-if="(totals.suggestion_created ?? 0) === 0"
        :icon="Sparkles"
        :title="t('ai.salesAnalytics.emptyTitle')"
        :description="t('ai.salesAnalytics.empty')"
      />

      <template v-else>
        <section class="rounded-xl border border-line bg-surface shadow-sm">
          <div class="border-b border-line px-4 py-3">
            <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesAnalytics.byDay') }}</h2>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-sm">
              <thead class="bg-surface-2 text-caption uppercase tracking-wide text-subtle">
                <tr>
                  <th class="px-4 py-2 text-start font-semibold">{{ t('ai.salesAnalytics.date') }}</th>
                  <th class="px-4 py-2 text-end font-semibold">{{ t('ai.salesAnalytics.suggestions') }}</th>
                  <th class="px-4 py-2 text-end font-semibold">{{ t('ai.salesAnalytics.submitted') }}</th>
                  <th class="px-4 py-2 text-end font-semibold">{{ t('ai.salesAnalytics.approved') }}</th>
                  <th class="px-4 py-2 text-end font-semibold">{{ t('ai.salesAnalytics.autoReplies') }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-line">
                <tr v-for="row in data.by_day" :key="row.date">
                  <td class="px-4 py-2 text-ink">{{ row.date }}</td>
                  <td class="px-4 py-2 text-end text-ink tabular-nums">{{ formatNumber(row.suggestions) }}</td>
                  <td class="px-4 py-2 text-end text-ink tabular-nums">{{ formatNumber(row.proposals) }}</td>
                  <td class="px-4 py-2 text-end text-ink tabular-nums">{{ formatNumber(row.approved) }}</td>
                  <td class="px-4 py-2 text-end text-ink tabular-nums">{{ formatNumber(row.auto_replies) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <div class="grid gap-4 lg:grid-cols-2">
          <section
            v-if="data.block_reasons.length > 0"
            class="rounded-xl border border-line bg-surface p-4 shadow-sm"
          >
            <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesAnalytics.blocked') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('ai.salesAnalytics.blockedHint') }}</p>
            <ul class="mt-3 space-y-2">
              <li
                v-for="reason in data.block_reasons"
                :key="reason.reason"
                class="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2"
              >
                <span class="min-w-0 truncate text-sm text-ink">
                  {{ tDynamic('ai.salesAnalytics.reason', reason.reason) }}
                </span>
                <span class="shrink-0 text-sm font-semibold text-ink tabular-nums">
                  {{ formatNumber(reason.count) }}
                </span>
              </li>
            </ul>
          </section>

          <section
            v-if="data.by_store.length > 0"
            class="rounded-xl border border-line bg-surface p-4 shadow-sm"
          >
            <h2 class="text-h4 font-semibold text-ink">{{ t('ai.salesAnalytics.byStore') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('ai.salesAnalytics.byStoreHint') }}</p>
            <ul class="mt-3 space-y-2">
              <li
                v-for="row in data.by_store"
                :key="row.store_id ?? 'workspace'"
                class="flex items-center justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2"
              >
                <span class="min-w-0 truncate text-sm text-ink">
                  {{ row.store_id === null ? t('ai.salesAnalytics.workspaceWide') : `#${row.store_id}` }}
                </span>
                <span class="shrink-0 text-caption text-muted">
                  {{ t('ai.salesAnalytics.storeBreakdown', {
                    suggestions: row.suggestions,
                    approved: row.approved,
                    replies: row.auto_replies,
                  }) }}
                </span>
              </li>
            </ul>
          </section>
        </div>
      </template>

      <p class="text-caption text-subtle">
        {{ t('ai.salesAnalytics.since', { date: data.since, days: data.window_days }) }}
      </p>
    </template>
  </div>
</template>
