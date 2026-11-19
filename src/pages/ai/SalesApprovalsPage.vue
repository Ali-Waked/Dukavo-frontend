<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { fetchSalesApprovals } from '@/services/aiService'
import { approveCart, rejectCart } from '@/services/cartService'
import { fetchStores } from '@/services/storeService'
import type { Paginated } from '@/types/api'
import type { Cart } from '@/types/cart'
import type { Store } from '@/types/catalogue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { Check, Clock, Package, RefreshCw, ShieldCheck, ShoppingCart, X } from '@/components/icons'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * The approval queue for AI-prepared order proposals.
 *
 * A proposal here is a cart, not an order. Approval reprices it on the server
 * and creates the order only if the total still matches what the reviewer saw;
 * a moved total comes back as a refusal, and the row is reloaded with the new
 * figure instead of being silently accepted. Rejection records an internal
 * reason and releases the stock hold.
 *
 * The buttons are hidden without `ai_sales.approve`, but the cart route checks
 * the same permission again on every decision.
 */

const PER_PAGE = 20

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canApprove = computed(() => auth.can('ai_sales.approve'))

const rows = ref<Cart[]>([])
const meta = ref<Paginated<Cart>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)
const storeFilter = ref('')
const stores = ref<Store[]>([])

const approveTarget = ref<Cart | null>(null)
const rejectTarget = ref<Cart | null>(null)
const rejectReason = ref('')
const busy = ref<'approve' | 'reject' | null>(null)
const decisionError = ref<string | null>(null)

const storeOptions = computed(() => [
  { value: '', label: t('common.all') },
  ...stores.value.map((store) => ({ value: String(store.id), label: store.name })),
])

function messageFor(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }

  return t('error.title')
}

async function loadStores(): Promise<void> {
  try {
    stores.value = await fetchStores()
  } catch {
    // A missing store list only costs the filter, not the queue.
    stores.value = []
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const result = await fetchSalesApprovals({
      storeId: storeFilter.value === '' ? null : Number(storeFilter.value),
      page: page.value,
      perPage: PER_PAGE,
    })

    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = messageFor(caught)
  } finally {
    loading.value = false
  }
}

function onStoreChange(): void {
  page.value = 1
  void load()
}

function openApprove(cart: Cart): void {
  approveTarget.value = cart
  decisionError.value = null
}

function openReject(cart: Cart): void {
  rejectTarget.value = cart
  rejectReason.value = ''
  decisionError.value = null
}

function conversationId(cart: Cart): number | null {
  return cart.conversation?.id ?? null
}

async function confirmApprove(): Promise<void> {
  const cart = approveTarget.value
  const id = cart ? conversationId(cart) : null

  if (!cart || id === null || busy.value !== null) return

  busy.value = 'approve'
  decisionError.value = null

  try {
    const order = await approveCart(id, {
      version: cart.version,
      expected_grand_total: cart.grand_total,
    })

    toast.success(t('ai.salesApprovals.approved', { number: order.order_number }))
    approveTarget.value = null
    await load()
  } catch (caught) {
    decisionError.value = messageFor(caught)

    // A moved total means the reviewer is looking at stale money. Reload the
    // row so the next attempt is made against the current figure.
    if (caught instanceof ApiError && caught.code === 'cart_total_changed') {
      await load()
    }
  } finally {
    busy.value = null
  }
}

async function confirmReject(): Promise<void> {
  const cart = rejectTarget.value
  const id = cart ? conversationId(cart) : null

  if (!cart || id === null || busy.value !== null) return

  busy.value = 'reject'
  decisionError.value = null

  try {
    await rejectCart(id, {
      version: cart.version,
      reason: rejectReason.value.trim() || null,
    })

    toast.success(t('ai.salesApprovals.rejected'))
    rejectTarget.value = null
    await load()
  } catch (caught) {
    decisionError.value = messageFor(caught)
  } finally {
    busy.value = null
  }
}

function isExpired(cart: Cart): boolean {
  return cart.stock_hold_expires_in_seconds <= 0 || cart.stock_hold_active === false
}

function modeLabel(cart: Cart): string {
  return cart.confirmation_mode
    ? tDynamic('ai.salesMode', cart.confirmation_mode)
    : (cart.confirmation_mode_label ?? '—')
}

onMounted(async () => {
  void loadStores()
  await load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('ai.salesApprovals.title')" :description="t('ai.salesApprovals.description')">
      <template #actions>
        <BaseSelect
          v-model="storeFilter"
          :options="storeOptions"
          :aria-label="t('ai.salesApprovals.storeFilter')"
          class="w-56"
          @update:model-value="onStoreChange"
        />
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="!canApprove" tone="info">
      {{ t('ai.salesApprovals.readOnly') }}
    </BaseAlert>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div v-if="loading" class="space-y-3" aria-hidden="true">
      <div v-for="index in 3" :key="index" class="h-32 animate-pulse rounded-xl bg-surface-2" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      :icon="ShieldCheck"
      :title="t('ai.salesApprovals.emptyTitle')"
      :description="t('ai.salesApprovals.empty')"
    />

    <ul v-else class="space-y-3">
      <li
        v-for="cart in rows"
        :key="cart.id"
        class="rounded-xl border border-line bg-surface p-4 shadow-sm"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0 space-y-1">
            <div class="flex flex-wrap items-center gap-2">
              <BaseBadge tone="warning" size="sm">{{ t('status.cart.pending_approval') }}</BaseBadge>
              <BaseBadge tone="neutral" size="sm">{{ modeLabel(cart) }}</BaseBadge>
              <BaseBadge v-if="cart.stock_hold_active" tone="info" size="sm">
                <Clock class="size-3" aria-hidden="true" />
                {{ t('ai.salesApprovals.holdUntil', { time: formatDateTime(cart.stock_hold_expires_at) }) }}
              </BaseBadge>
              <BaseBadge v-else tone="danger" size="sm">
                {{ t('ai.salesApprovals.holdExpired') }}
              </BaseBadge>
            </div>
            <p class="text-h3 font-semibold text-ink">
              {{ cart.customer?.name || t('ai.salesApprovals.unknownCustomer') }}
            </p>
            <p class="text-small text-muted">
              {{ cart.store?.name ?? '—' }}
              <template v-if="cart.customer?.phone"> · {{ cart.customer.phone }}</template>
            </p>
          </div>

          <div class="text-end">
            <p class="text-caption text-muted">{{ t('ai.salesApprovals.total') }}</p>
            <p class="text-h2 font-semibold text-ink tabular-nums">
              {{ formatCurrency(cart.grand_total, cart.currency) }}
            </p>
          </div>
        </div>

        <ul class="mt-3 divide-y divide-line rounded-lg border border-line">
          <li
            v-for="item in cart.items"
            :key="item.id"
            class="flex items-start justify-between gap-3 px-3 py-2"
          >
            <div class="flex min-w-0 items-start gap-2">
              <Package class="mt-0.5 size-4 shrink-0 text-muted" aria-hidden="true" />
              <div class="min-w-0">
                <p class="truncate text-sm font-medium text-ink">{{ item.name }}</p>
                <p class="text-caption text-muted">
                  {{ item.quantity }} × {{ formatCurrency(item.unit_price, cart.currency) }}
                  <span v-if="!item.is_available" class="text-danger-ink">
                    · {{ t('ai.salesApprovals.lineShort', { available: item.available }) }}
                  </span>
                </p>
              </div>
            </div>
            <p class="shrink-0 text-sm font-semibold text-ink tabular-nums">
              {{ formatCurrency(item.line_total, cart.currency) }}
            </p>
          </li>
        </ul>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p class="text-caption text-muted">
            {{ t('ai.salesApprovals.requested', { time: formatDateTime(cart.approval_requested_at) }) }}
          </p>
          <div class="flex flex-wrap gap-2">
            <BaseButton
              v-if="canApprove"
              size="sm"
              :icon="Check"
              :disabled="busy !== null"
              @click="openApprove(cart)"
            >
              {{ t('ai.salesApprovals.approve') }}
            </BaseButton>
            <BaseButton
              v-if="canApprove"
              size="sm"
              variant="secondary"
              :icon="X"
              :disabled="busy !== null"
              @click="openReject(cart)"
            >
              {{ t('ai.salesApprovals.reject') }}
            </BaseButton>
          </div>
        </div>
      </li>
    </ul>

    <BasePagination
      v-if="meta && meta.last_page > 1"
      :meta="meta"
      :disabled="loading"
      @change="(value) => { page = value; load() }"
    />

    <!-- Approve -->
    <BaseModal
      :open="approveTarget !== null"
      :title="t('ai.salesApprovals.approveTitle')"
      :description="t('ai.salesApprovals.approveDescription')"
      @close="approveTarget = null"
    >
      <div v-if="approveTarget" class="space-y-3">
        <div class="rounded-lg border border-line bg-surface-2 p-3">
          <p class="text-small text-muted">{{ t('ai.salesApprovals.total') }}</p>
          <p class="text-h2 font-semibold text-ink tabular-nums">
            {{ formatCurrency(approveTarget.grand_total, approveTarget.currency) }}
          </p>
          <p class="mt-1 text-caption text-muted">
            {{ t('ai.salesApprovals.repriceNotice') }}
          </p>
        </div>

        <BaseAlert v-if="isExpired(approveTarget)" tone="warning">
          {{ t('ai.salesApprovals.expiredNotice') }}
        </BaseAlert>

        <BaseAlert v-if="decisionError" tone="danger" dismissible @dismiss="decisionError = null">
          {{ decisionError }}
        </BaseAlert>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="busy !== null" @click="approveTarget = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :icon="ShoppingCart" :loading="busy === 'approve'" :disabled="busy !== null" @click="confirmApprove">
          {{ t('ai.salesApprovals.approveAndCreate') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Reject -->
    <BaseModal
      :open="rejectTarget !== null"
      :title="t('ai.salesApprovals.rejectTitle')"
      :description="t('ai.salesApprovals.rejectDescription')"
      @close="rejectTarget = null"
    >
      <div v-if="rejectTarget" class="space-y-3">
        <BaseTextarea
          v-model="rejectReason"
          :label="t('ai.salesApprovals.rejectReason')"
          :rows="3"
          :maxlength="1000"
          :hint="t('ai.salesApprovals.rejectReasonHint')"
        />

        <BaseAlert v-if="decisionError" tone="danger" dismissible @dismiss="decisionError = null">
          {{ decisionError }}
        </BaseAlert>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="busy !== null" @click="rejectTarget = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="busy === 'reject'" :disabled="busy !== null" @click="confirmReject">
          {{ t('ai.salesApprovals.reject') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
