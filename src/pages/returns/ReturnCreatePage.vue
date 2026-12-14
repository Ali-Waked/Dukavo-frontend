<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftRight, RefreshCw } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { fetchOrder } from '@/services/orderService'
import { fetchProducts } from '@/services/productService'
import { createReturn, fetchReturnEligibility } from '@/services/returnService'
import type { Order } from '@/types/commerce'
import type { Product } from '@/types/catalogue'
import type {
  CreateReturnPayload,
  ReturnEligibility,
  ReturnEligibilityLine,
  ReturnReason,
  ReturnResolution,
} from '@/types/returns'
import { formatCurrency, formatDate } from '@/utils/format'

/**
 * Open a return against a delivered order.
 *
 * Everything that could change what a return is worth — prices, the policy
 * window, how many units are still unreturned — comes from the server's
 * eligibility answer. The form only chooses lines and quantities; it never
 * computes a refund or decides that an order qualifies.
 */

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const order = ref<Order | null>(null)
const eligibility = ref<ReturnEligibility | null>(null)
const loading = ref(true)
const loadError = ref<string | null>(null)

const submitError = ref<string | null>(null)
const submitting = ref(false)

const resolution = ref<string>('refund')
const reason = ref<string>('damaged')
const description = ref('')

const quantities = ref<Record<number, number>>({})
const replacements = ref<Record<number, { variant: string; quantity: number }>>({})

const products = ref<Product[]>([])
const productsLoaded = ref(false)
const productsLoading = ref(false)

const orderNumber = computed(() =>
  typeof route.params.orderNumber === 'string' ? route.params.orderNumber : '',
)

const canReadProducts = computed(() => auth.can('products.view'))

const lines = computed<ReturnEligibilityLine[]>(() => eligibility.value?.returnable_items ?? [])

const eligibleLines = computed(() => lines.value.filter((line) => line.eligible))

const allowedReasons = computed(() =>
  (['wrong_item', 'damaged', 'defective', 'not_as_described', 'changed_mind', 'other'] as ReturnReason[]).map(
    (value) => ({ value, label: t(`returns.reason.${value}` as Parameters<typeof t>[0]) }),
  ),
)

const resolutionOptions = computed(() => {
  const options = [{ value: 'refund', label: t('returns.resolution.refund') }]

  // An exchange needs a catalogue to choose the replacement from; without the
  // products grant the option would only produce a 403 later.
  if (eligibility.value?.allow_exchanges && canReadProducts.value) {
    options.push({ value: 'exchange', label: t('returns.resolution.exchange') })
  }

  return options
})

const isExchange = computed(() => resolution.value === 'exchange')

const replacementOptions = computed(() =>
  products.value.flatMap((product) =>
    (product.variants ?? []).map((variant) => ({
      value: String(variant.id),
      label: `${product.name} — ${variant.name}`,
    })),
  ),
)

function backendReason(code: string | null | undefined): string {
  switch (code) {
    case 'returns_disabled':
      return t('returns.eligibility.disabled')
    case 'order_not_returnable':
      return t('returns.eligibility.not_delivered')
    case 'outside_return_window':
      return t('returns.eligibility.expired')
    case 'no_returnable_items':
      return t('returns.eligibility.already_returned')
    case 'category_excluded':
      return t('returns.eligibility.item_excluded')
    case 'already_returned':
      return t('returns.eligibility.item_returned')
    default:
      return code ?? t('error.title')
  }
}

function messageOf(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }
  return t('error.title')
}

async function load(): Promise<void> {
  if (orderNumber.value === '') {
    loadError.value = t('returns.orderFetchFailed')
    loading.value = false
    return
  }

  loading.value = true
  loadError.value = null

  try {
    const current = await fetchOrder(orderNumber.value)
    order.value = current
    eligibility.value = await fetchReturnEligibility(current.id)

    const initialQuantities: Record<number, number> = {}
    const initialReplacements: Record<number, { variant: string; quantity: number }> = {}

    for (const line of eligibility.value.returnable_items) {
      initialQuantities[line.order_item_id] = 0
      initialReplacements[line.order_item_id] = { variant: '', quantity: 1 }
    }

    quantities.value = initialQuantities
    replacements.value = initialReplacements
  } catch (caught) {
    order.value = null
    eligibility.value = null
    loadError.value = messageOf(caught)
  } finally {
    loading.value = false
  }
}

/**
 * Load the replacement catalogue only when an exchange is actually possible.
 */
async function loadProducts(): Promise<void> {
  if (productsLoaded.value || productsLoading.value) return
  const storeId = order.value?.store_id
  if (!storeId) return

  productsLoading.value = true

  try {
    const result = await fetchProducts({ store_id: storeId, per_page: 100 })
    products.value = result.data
    productsLoaded.value = true
  } catch {
    // A catalogue that will not load simply leaves the exchange option out;
    // the refund path must still work.
    products.value = []
  } finally {
    productsLoading.value = false
  }
}

watch(resolution, (next) => {
  if (next === 'exchange') {
    void loadProducts()
  }
})

function setQuantity(line: ReturnEligibilityLine, value: number | string): void {
  const quantity = Math.max(0, Math.min(Number(value) || 0, line.returnable_quantity))
  quantities.value[line.order_item_id] = quantity

  // The replacement starts at the same count the customer sends back; the
  // merchant can change it, but an empty default reads as broken.
  const replacement = replacements.value[line.order_item_id]
  if (replacement && replacement.quantity < 1) {
    replacement.quantity = Math.max(1, quantity)
  } else if (replacement && quantity > 0) {
    replacement.quantity = quantity
  }
}

function setReplacementQuantity(line: ReturnEligibilityLine, value: number | string): void {
  const replacement = replacements.value[line.order_item_id]
  if (!replacement) return
  replacement.quantity = Math.max(1, Number(value) || 1)
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `return-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

async function submit(): Promise<void> {
  const selected = eligibleLines.value.filter((line) => (quantities.value[line.order_item_id] ?? 0) > 0)

  if (selected.length === 0) {
    submitError.value = t('returns.createNoItems')
    return
  }

  if (isExchange.value) {
    for (const line of selected) {
      const replacement = replacements.value[line.order_item_id]
      if (!replacement?.variant || replacement.quantity < 1) {
        submitError.value = t('returns.createNeedsQuantity')
        return
      }
    }
  }

  const payload: CreateReturnPayload = {
    resolution: resolution.value as ReturnResolution,
    reason: reason.value as ReturnReason,
    description: description.value.trim() || null,
    idempotency_key: newIdempotencyKey(),
    items: selected.map((line) => ({
      order_item_id: line.order_item_id,
      quantity: quantities.value[line.order_item_id] ?? 0,
      ...(isExchange.value
        ? {
            replacement_variant_id: Number(replacements.value[line.order_item_id]!.variant),
            replacement_quantity: replacements.value[line.order_item_id]!.quantity,
          }
        : {}),
    })),
  }

  submitting.value = true
  submitError.value = null

  try {
    const created = await createReturn(order.value!.id, payload, payload.idempotency_key ?? undefined)
    toast.success(t('returns.createSuccess', { reference: created.reference }))
    await router.push({ name: 'returns.show', params: { id: created.id } })
  } catch (caught) {
    submitError.value = messageOf(caught)
  } finally {
    submitting.value = false
  }
}

onMounted(() => void load())
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="t('returns.createTitle')"
      :description="t('returns.createSubtitle')"
    >
      <template #actions>
        <BaseButton variant="secondary" :to="{ name: 'orders.show', params: { orderNumber } }">
          {{ t('orders.backToList') }}
        </BaseButton>
      </template>
    </PageHeader>

    <div v-if="loading" class="surface p-5">
      <BaseSkeleton :rows="6" height="h-5" />
    </div>

    <BaseAlert v-else-if="loadError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ loadError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <BaseEmptyState
      v-else-if="eligibility && !eligibility.eligible"
      :title="t('returns.createIneligible')"
      :description="backendReason(eligibility.reason)"
      :icon="ArrowLeftRight"
    >
      <template #action>
        <BaseButton variant="secondary" :to="{ name: 'orders.show', params: { orderNumber } }">
          {{ t('orders.backToList') }}
        </BaseButton>
      </template>
    </BaseEmptyState>

    <form v-else-if="order && eligibility" class="space-y-5" @submit.prevent="submit">
      <BaseAlert v-if="submitError" tone="danger" :title="t('error.title')">
        {{ submitError }}
      </BaseAlert>

      <section class="surface space-y-4 p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.order') }}</p>
            <p class="font-medium text-ink" dir="ltr">{{ order.order_number }}</p>
          </div>

          <div v-if="eligibility.window_ends_at" class="text-end">
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">{{ t('returns.windowEnds', { date: formatDate(eligibility.window_ends_at) }) }}</p>
            <p class="text-sm text-muted">{{ eligibility.shipping_responsibility === 'merchant' ? t('returns.shippingResponsibility.merchant') : t('returns.shippingResponsibility.customer') }}</p>
          </div>
        </div>

        <div v-if="eligibility.requires_approval" class="rounded-md bg-surface-2 px-4 py-3 text-sm text-muted">
          {{ t('returns.requiresApproval') }}
        </div>

        <BaseSelect
          v-model="resolution"
          :label="t('returns.createResolution')"
          :options="resolutionOptions"
        />

        <BaseSelect
          v-model="reason"
          :label="t('returns.createReason')"
          :options="allowedReasons"
        />

        <BaseTextarea
          v-model="description"
          :label="t('returns.createDescription')"
          :hint="t('returns.createDescriptionHint')"
          :rows="4"
        />
      </section>

      <section class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('returns.createItems') }}</h2>

        <div class="mt-4 space-y-4">
          <div
            v-for="line in lines"
            :key="line.order_item_id"
            class="grid items-end gap-3 border-b border-line pb-4 sm:grid-cols-12"
          >
            <div class="sm:col-span-5">
              <p class="font-medium text-ink">{{ line.name }}</p>
              <p v-if="line.sku" class="text-caption text-subtle">{{ line.sku }}</p>
              <p class="mt-1 text-caption text-subtle">
                {{ formatCurrency(line.unit_price, order.currency) }} ·
                {{ t('returns.remaining') }}: {{ line.returnable_quantity }}
              </p>
            </div>

            <div class="sm:col-span-3">
              <BaseInput
                :model-value="String(quantities[line.order_item_id] ?? 0)"
                type="number"
                min="0"
                :max="line.returnable_quantity"
                :label="t('returns.createQuantity')"
                :disabled="!line.eligible"
                @update:model-value="setQuantity(line, $event)"
              />
            </div>

            <div v-if="line.eligible && isExchange && (quantities[line.order_item_id] ?? 0) > 0" class="sm:col-span-4">
              <BaseSelect
                v-model="replacements[line.order_item_id]!.variant"
                :label="t('returns.createReplacement')"
                :options="replacementOptions"
                :loading="productsLoading"
                :hint="t('returns.createReplacementHint')"
              />
              <BaseInput
                :model-value="String(replacements[line.order_item_id]!.quantity)"
                class="mt-3"
                type="number"
                min="1"
                :label="t('returns.createQuantity')"
                @update:model-value="setReplacementQuantity(line, $event)"
              />
            </div>

            <p v-if="!line.eligible" class="text-caption text-danger-ink sm:col-span-4">
              {{ backendReason(line.reason) }}
            </p>
          </div>
        </div>
      </section>

      <div class="flex flex-wrap items-center justify-end gap-3">
        <BaseButton variant="secondary" :to="{ name: 'orders.show', params: { orderNumber } }">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton type="submit" :icon="ArrowLeftRight" :loading="submitting">
          {{ t('returns.createSubmit') }}
        </BaseButton>
      </div>
    </form>
  </div>
</template>
