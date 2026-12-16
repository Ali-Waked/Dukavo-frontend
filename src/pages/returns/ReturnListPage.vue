<script setup lang="ts">
import { statusLabel } from '@/utils/statusLabel'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowLeftRight, Eye, ListFilter, MoreHorizontal, RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useDebounce } from '@/composables/useDebounce'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { fetchReturns } from '@/services/returnService'
import type { ReturnRequest, ReturnResolution, ReturnStatus } from '@/types/returns'
import type { Paginated } from '@/types/api'
import { statusTone } from '@/utils/status'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * Return and exchange cases.
 *
 * The list is read-only: every action lives on the detail page, where the case
 * shows its own history, its refunds and the stock outcome of each line. A
 * return is never resolved by its order number, so the row links by the case's
 * numeric id and displays the reference the customer was given.
 */

const { t } = useI18n()

const PER_PAGE = 15

const query = ref('')
const status = ref('')
const resolution = ref('')
const page = ref(1)

const debouncedQuery = useDebounce(query, 300)

const rows = ref<ReturnRequest[]>([])
const meta = ref<Paginated<ReturnRequest>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)

const hasFilters = computed(
  () => query.value !== '' || status.value !== '' || resolution.value !== '',
)

const isEmpty = computed(() => rows.value.length === 0)

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'requested', label: t('status.return.requested') },
  { value: 'under_review', label: t('status.return.under_review') },
  { value: 'approved', label: t('status.return.approved') },
  { value: 'awaiting_shipment', label: t('status.return.awaiting_shipment') },
  { value: 'received', label: t('status.return.received') },
  { value: 'inspected', label: t('status.return.inspected') },
  { value: 'refund_pending', label: t('status.return.refund_pending') },
  { value: 'completed', label: t('status.return.completed') },
  { value: 'rejected', label: t('status.return.rejected') },
  { value: 'cancelled', label: t('status.return.cancelled') },
])

const resolutionOptions = computed(() => [
  { value: '', label: t('common.all') },
  { value: 'refund', label: t('returns.resolution.refund') },
  { value: 'exchange', label: t('returns.resolution.exchange') },
])

const columns = computed<TableColumn[]>(() => [
  { key: 'reference', label: t('returns.reference') },
  { key: 'order', label: t('returns.order') },
  { key: 'requested', label: t('returns.requested') },
  { key: 'resolution', label: t('returns.resolution'), width: '9rem' },
  { key: 'status', label: t('common.status'), width: '10rem' },
  { key: 'refund', label: t('returns.refund'), align: 'end' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

/** Older responses must not repaint the table over a newer filter result. */
let requestId = 0

async function load(): Promise<void> {
  const id = ++requestId
  loading.value = true
  error.value = null

  try {
    const result = await fetchReturns({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      status: status.value ? (status.value as ReturnStatus) : undefined,
      resolution: resolution.value ? (resolution.value as ReturnResolution) : undefined,
    })

    if (id !== requestId) return
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    if (id !== requestId) return
    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : caught instanceof ApiError
          ? caught.message
          : t('error.title')
  } finally {
    if (id === requestId) loading.value = false
  }
}

watch(debouncedQuery, () => {
  page.value = 1
  void load()
})

watch([status, resolution], () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

function clearFilters(): void {
  query.value = ''
  status.value = ''
  resolution.value = ''
  page.value = 1
  void load()
}

onMounted(() => void load())
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('returns.title')" :description="t('returns.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" to="/returns/policy">
          {{ t('returns.policy.title') }}
        </BaseButton>
        <BaseButton variant="secondary" :icon="ArrowLeftRight" to="/orders">
          {{ t('orders.title') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('returns.search')"
      />

      <BaseSelect
        v-model="status"
        class="w-48"
        :label="t('returns.filterStatus')"
        :options="statusOptions"
      />

      <BaseSelect
        v-model="resolution"
        class="w-44"
        :label="t('returns.filterResolution')"
        :options="resolutionOptions"
      />

      <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="entry in rows" :key="entry.id">
          <td class="px-4 py-3">
            <RouterLink
              :to="{ name: 'returns.show', params: { id: entry.id } }"
              dir="ltr"
              class="block max-w-max whitespace-nowrap rounded-md font-medium text-ink [unicode-bidi:isolate] hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              {{ entry.reference }}
            </RouterLink>
            <span class="mt-0.5 block max-w-max truncate text-caption text-subtle">
              {{ entry.customer?.name || '—' }}
            </span>
          </td>

          <td class="whitespace-nowrap px-4 py-3 text-muted">
            <RouterLink
              v-if="entry.order_number"
              :to="{ name: 'orders.show', params: { orderNumber: entry.order_number } }"
              dir="ltr"
              class="rounded-md [unicode-bidi:isolate] hover:text-brand-ink"
            >
              {{ entry.order_number }}
            </RouterLink>
            <span v-else>—</span>
          </td>

          <td class="whitespace-nowrap px-4 py-3 text-muted">
            {{ formatDateTime(entry.requested_at ?? entry.created_at) }}
          </td>

          <td class="px-4 py-3">
            <BaseBadge tone="neutral">{{ entry.resolution_label }}</BaseBadge>
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(entry.status)" dot>{{ statusLabel('return', entry.status, entry.status_label) }}</BaseBadge>
          </td>

          <td class="px-4 py-3 text-end font-medium tabular-nums text-ink">
            <span dir="ltr" class="whitespace-nowrap [unicode-bidi:isolate]">
              {{ formatCurrency(entry.refunded_total, entry.currency) }}
            </span>
            <span
              v-if="entry.remaining_refundable > 0"
              class="mt-0.5 block text-caption text-subtle"
            >
              {{ formatCurrency(entry.remaining_refundable, entry.currency) }}
            </span>
          </td>

          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseDropdown align="end">
                <template #trigger>
                  <span
                    class="btn-icon"
                    role="button"
                    :aria-label="t('action.moreActions')"
                    :title="t('action.moreActions')"
                  >
                    <MoreHorizontal class="size-5" />
                  </span>
                </template>

                <template #default="{ close }">
                  <RouterLink
                    :to="{ name: 'returns.show', params: { id: entry.id } }"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close()"
                  >
                    <Eye class="size-4 text-muted" />
                    {{ t('action.view') }}
                  </RouterLink>
                </template>
              </BaseDropdown>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="isEmpty && hasFilters"
            :title="t('returns.emptyFilterTitle')"
            :description="t('returns.emptyFilterBody')"
            :icon="ListFilter"
          >
            <template #action>
              <BaseButton variant="secondary" @click="clearFilters">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="isEmpty"
            :title="t('returns.emptyTitle')"
            :description="t('returns.emptyBody')"
            :icon="ArrowLeftRight"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>
  </div>
</template>
