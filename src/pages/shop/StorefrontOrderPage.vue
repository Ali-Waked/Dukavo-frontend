<script setup lang="ts">
import { statusLabel } from '@/utils/statusLabel'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  MessageCircle,
  Package,
  Phone,
  Printer,
  RefreshCw,
  ShoppingBag,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import { useI18n } from '@/i18n'
import { useSeo } from '@/composables/useSeo'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  createPublicReturn,
  fetchPublicOrder,
  fetchPublicProducts,
  fetchPublicReturnEligibility,
  fetchPublicReturns,
  retryPublicOrderPayment,
} from '@/services/storefrontService'
import { useStorefrontStore } from '@/stores/storefrontStore'
import { listTrackedOrders, rememberTrackedOrder } from '@/utils/storefrontOrders'
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format'
import { statusTone } from '@/utils/status'
import type {
  PublicOrder,
  PublicOrderPayment,
  PublicProduct,
  PublicReturn,
  PublicReturnEligibility,
  PublicReturnEligibilityLine,
} from '@/types/storefront'

/**
 * One order, addressed by its tracking token.
 *
 * The token in the URL is the authorisation; there is no guest session. The
 * page is deliberately printable and only shows what the store chose to share
 * with the customer — no internal ids, costs or merchant notes.
 */

const { t } = useI18n()
const route = useRoute()
const toast = useToast()
const { set: setSeo } = useSeo()
const storefront = useStorefrontStore()

const order = ref<PublicOrder | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const notFound = ref(false)
const copied = ref(false)
const retrying = ref(false)
const paymentError = ref<string | null>(null)
const retryMethodCode = ref('')

/** Poll handle; provider confirmation arrives by webhook, not the redirect. */
let pollTimer: number | null = null

const tenantSlug = computed(() => String(route.params.tenantSlug ?? ''))
const storeSlug = computed(() => String(route.params.storeSlug ?? ''))
const token = computed(() => String(route.params.token ?? ''))
const basePath = computed(() => storefront.basePath)
const placed = computed(() => route.query.placed === '1')
const currencyDecimals = computed(() => storefront.storefront?.currency_decimals ?? undefined)

const recentOrderCount = computed(
  () => listTrackedOrders(tenantSlug.value, storeSlug.value).length,
)

const payment = computed<PublicOrderPayment | null>(() => order.value?.payment ?? null)

/** A hosted page is still open; the customer may not have finished yet. */
const paymentPending = computed(() => {
  const status = payment.value?.status
  return status === 'pending' || status === 'requires_action' || status === 'processing'
})

const canPayNow = computed(() => paymentPending.value && Boolean(payment.value?.checkout_url))
const canRetry = computed(() => Boolean(payment.value?.retry_allowed) && !canPayNow.value)

const onlineRails = computed(
  () => storefront.paymentMethods.find((method) => method.code === 'online' && method.available)?.methods ?? [],
)

const retryMethodOptions = computed(() =>
  onlineRails.value.map((rail) => ({ value: rail.code, label: `${rail.label} · ${rail.provider_name}` })),
)

const bankInstructions = computed(() => {
  if (order.value?.payment_method !== 'bank_transfer') return null
  return storefront.paymentMethods.find((method) => method.code === 'bank_transfer')?.instructions ?? null
})

const addressLines = computed<string[]>(() => {
  const address = order.value?.shipping_address
  if (!address || typeof address !== 'object') return []

  const record = address as Record<string, unknown>
  return ['line_one', 'line_two', 'city', 'state', 'postal_code', 'country']
    .map((key) => record[key])
    .filter((value): value is string => typeof value === 'string' && value.trim() !== '')
})

const contactChannels = computed(() => {
  const store = order.value?.store
  if (!store) return []

  return [
    { key: 'email', icon: Mail, href: store.email ? `mailto:${store.email}` : null, label: store.email },
    { key: 'phone', icon: Phone, href: store.phone ? `tel:${store.phone}` : null, label: store.phone },
  ].filter((channel) => Boolean(channel.href && channel.label))
})

/* --------------------------------------------------------------- returns */

const returns = ref<PublicReturn[]>([])
const returnEligibility = ref<PublicReturnEligibility | null>(null)
const returnsLoading = ref(false)
const returnsError = ref<string | null>(null)

const returnFormOpen = ref(false)
const returnResolution = ref<string>('refund')
const returnReason = ref<string>('damaged')
const returnDescription = ref('')
const returnQuantities = ref<Record<number, number>>({})
const returnReplacements = ref<Record<number, { variant: string; quantity: number }>>({})
const returnProducts = ref<PublicProduct[]>([])
const returnProductsLoaded = ref(false)
const returnProductsLoading = ref(false)
const returnSubmitting = ref(false)
const returnSubmitError = ref<string | null>(null)

const returnEligibleLines = computed<PublicReturnEligibilityLine[]>(() =>
  (returnEligibility.value?.returnable_items ?? []).filter((line) => line.eligible),
)

const returnReasonOptions = computed(() =>
  (['wrong_item', 'damaged', 'defective', 'not_as_described', 'changed_mind', 'other'] as const).map(
    (value) => ({ value, label: t(`returns.reason.${value}` as Parameters<typeof t>[0]) }),
  ),
)

const returnResolutionOptions = computed(() => {
  const options = [{ value: 'refund', label: t('returns.resolution.refund') }]

  if (returnEligibility.value?.allow_exchanges) {
    options.push({ value: 'exchange', label: t('returns.resolution.exchange') })
  }

  return options
})

const isReturnExchange = computed(() => returnResolution.value === 'exchange')

const returnReplacementOptions = computed(() =>
  returnProducts.value.flatMap((product) =>
    product.variants.map((variant) => ({
      value: String(variant.id),
      label: `${product.name} — ${variant.name}`,
    })),
  ),
)

const canStartReturn = computed(
  () => Boolean(returnEligibility.value?.eligible) && !returnFormOpen.value,
)

function returnReasonText(code: string | null | undefined): string {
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
      return code ? code : t('shop.return.unavailable')
  }
}

function resetReturnForm(): void {
  returnResolution.value = 'refund'
  returnReason.value = 'damaged'
  returnDescription.value = ''
  returnSubmitError.value = null

  const quantities: Record<number, number> = {}
  const replacements: Record<number, { variant: string; quantity: number }> = {}

  for (const line of returnEligibility.value?.returnable_items ?? []) {
    quantities[line.order_item_id] = 0
    replacements[line.order_item_id] = { variant: '', quantity: 1 }
  }

  returnQuantities.value = quantities
  returnReplacements.value = replacements
}

async function loadReturns(): Promise<void> {
  returnsLoading.value = true
  returnsError.value = null

  try {
    const [list, eligibility] = await Promise.all([
      fetchPublicReturns(tenantSlug.value, storeSlug.value, token.value),
      fetchPublicReturnEligibility(tenantSlug.value, storeSlug.value, token.value),
    ])

    returns.value = list
    returnEligibility.value = eligibility
    resetReturnForm()
  } catch (caught) {
    returnsError.value =
      caught instanceof ApiError ? caught.message : t('shop.return.loadError')
  } finally {
    returnsLoading.value = false
  }
}

function openReturnForm(): void {
  resetReturnForm()
  returnFormOpen.value = true
}

function setReturnQuantity(line: PublicReturnEligibilityLine, value: number | string): void {
  const quantity = Math.max(0, Math.min(Number(value) || 0, line.returnable_quantity))
  returnQuantities.value[line.order_item_id] = quantity

  const replacement = returnReplacements.value[line.order_item_id]
  if (replacement && quantity > 0) {
    replacement.quantity = quantity
  }
}

function setReturnReplacementQuantity(line: PublicReturnEligibilityLine, value: number | string): void {
  const replacement = returnReplacements.value[line.order_item_id]
  if (!replacement) return
  replacement.quantity = Math.max(1, Number(value) || 1)
}

async function loadReturnProducts(): Promise<void> {
  if (returnProductsLoaded.value || returnProductsLoading.value) return

  returnProductsLoading.value = true

  try {
    const result = await fetchPublicProducts(tenantSlug.value, storeSlug.value, { per_page: 100 })
    returnProducts.value = result.data
    returnProductsLoaded.value = true
  } catch {
    returnProducts.value = []
  } finally {
    returnProductsLoading.value = false
  }
}

watch(returnResolution, (next) => {
  if (next === 'exchange') {
    void loadReturnProducts()
  }
})

function newReturnKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `return-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

async function submitPublicReturn(): Promise<void> {
  const selected = returnEligibleLines.value.filter(
    (line) => (returnQuantities.value[line.order_item_id] ?? 0) > 0,
  )

  if (selected.length === 0) {
    returnSubmitError.value = t('shop.return.selectItem')
    return
  }

  if (isReturnExchange.value) {
    for (const line of selected) {
      if (!returnReplacements.value[line.order_item_id]?.variant) {
        returnSubmitError.value = t('shop.return.selectItem')
        return
      }
    }
  }

  returnSubmitting.value = true
  returnSubmitError.value = null

  try {
    const created = await createPublicReturn(
      tenantSlug.value,
      storeSlug.value,
      token.value,
      {
        resolution: returnResolution.value as 'refund' | 'exchange',
        reason: returnReason.value,
        description: returnDescription.value.trim() || null,
        items: selected.map((line) => ({
          order_item_id: line.order_item_id,
          quantity: returnQuantities.value[line.order_item_id] ?? 0,
          ...(isReturnExchange.value
            ? {
                replacement_variant_id: Number(returnReplacements.value[line.order_item_id]!.variant),
                replacement_quantity: returnReplacements.value[line.order_item_id]!.quantity,
              }
            : {}),
        })),
      },
      newReturnKey(),
    )

    toast.success(t('shop.return.success', { reference: created.reference }))
    returnFormOpen.value = false
    await loadReturns()
  } catch (caught) {
    returnSubmitError.value =
      caught instanceof ApiError ? caught.message : t('shop.common.error')
  } finally {
    returnSubmitting.value = false
  }
}

function money(value: number): string {
  return formatCurrency(value, order.value?.currency, { decimals: currencyDecimals.value })
}

function printOrder(): void {
  window.print()
}

async function copyLink(): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.href)
    copied.value = true
    toast.success(t('shop.order.linkCopied'))
    window.setTimeout(() => (copied.value = false), 2500)
  } catch {
    toast.error(t('shop.order.copyFailed'))
  }
}

function syncRetryMethod(): void {
  if (retryMethodCode.value !== '') return
  retryMethodCode.value = payment.value?.method_code ?? onlineRails.value[0]?.code ?? ''
}

function stopPolling(): void {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer)
    pollTimer = null
  }
}

function startPolling(): void {
  stopPolling()

  if (!paymentPending.value) return

  // The webhook is authoritative; polling only refreshes what the customer
  // sees. It stops as soon as the attempt leaves a non-final state.
  pollTimer = window.setInterval(() => void refreshStatus(), 15000)
}

async function refreshStatus(): Promise<void> {
  try {
    const result = await fetchPublicOrder(tenantSlug.value, storeSlug.value, token.value)
    order.value = result

    if (!paymentPending.value) stopPolling()
  } catch {
    // A transient polling failure must not replace a readable order with an
    // error. The manual refresh button remains available.
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  notFound.value = false

  try {
    const result = await fetchPublicOrder(tenantSlug.value, storeSlug.value, token.value)
    order.value = result
    syncRetryMethod()

    rememberTrackedOrder(tenantSlug.value, storeSlug.value, {
      token: token.value,
      orderNumber: result.order_number,
      storeName: result.store?.name ?? storefront.storefront?.name ?? '',
      placedAt: result.placed_at ?? null,
    })

    setSeo({ title: `${t('shop.order.title')} ${result.order_number}`, noindex: true })

    // The return panel is only meaningful once the goods were delivered, but
    // loading it also surfaces an earlier case on a still-open order.
    if (result.status === 'delivered' || returns.value.length > 0) {
      void loadReturns()
    }
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 404) {
      notFound.value = true
    } else {
      error.value =
        caught instanceof ApiError && caught.isNetworkError
          ? t('shop.common.networkError')
          : caught instanceof ApiError
            ? caught.message
            : t('shop.common.error')
    }
    setSeo({ title: t('shop.order.title'), noindex: true })
  } finally {
    loading.value = false
    startPolling()
  }
}

function payNow(): void {
  const url = payment.value?.checkout_url

  if (url) {
    window.location.assign(url)
  }
}

async function retryPayment(): Promise<void> {
  if (retrying.value) return

  retrying.value = true
  paymentError.value = null

  try {
    const result = await retryPublicOrderPayment(
      tenantSlug.value,
      storeSlug.value,
      token.value,
      retryMethodCode.value || payment.value?.method_code || null,
    )
    order.value = result

    const url = result.payment?.checkout_url

    if (url) {
      // The provider hosts the payment page; the order stays unpaid until the
      // signed webhook says otherwise.
      window.location.assign(url)
      return
    }

    startPolling()
  } catch (caught) {
    paymentError.value =
      caught instanceof ApiError
        ? caught.message
        : t('shop.common.error')
  } finally {
    retrying.value = false
  }
}

onMounted(load)
watch(token, () => {
  stopPolling()
  paymentError.value = null
  retryMethodCode.value = ''
  void load()
})
onBeforeUnmount(stopPolling)
</script>

<template>
  <div class="mx-auto max-w-4xl px-4 py-8 md:px-6 md:py-10">
    <div class="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
      <RouterLink
        :to="`${basePath}/products`"
        class="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-ink"
      >
        <ArrowLeft class="size-4 rtl:rotate-180" aria-hidden="true" />
        {{ t('shop.order.continueShopping') }}
      </RouterLink>

      <div class="flex flex-wrap gap-2">
        <BaseButton variant="ghost" size="sm" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('shop.common.retry') }}
        </BaseButton>
        <BaseButton v-if="order" variant="secondary" size="sm" :icon="Printer" @click="printOrder">
          {{ t('shop.order.print') }}
        </BaseButton>
      </div>
    </div>

    <BaseAlert v-if="error" tone="danger" class="mb-5" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>

    <!-- Loading -->
    <div v-if="loading" class="space-y-4">
      <BaseSkeleton block height="h-28" />
      <BaseSkeleton block height="h-48" />
      <BaseSkeleton block height="h-32" />
    </div>

    <!-- Missing -->
    <div v-else-if="!order" class="surface">
      <BaseEmptyState
        :icon="Package"
        :title="notFound ? t('shop.order.notFoundTitle') : t('shop.common.error')"
        :description="notFound ? t('shop.order.notFoundBody') : (error ?? t('shop.common.error'))"
      >
        <template #action>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <BaseButton :to="`${basePath}/track`" variant="secondary">
              {{ t('shop.track.title') }}
            </BaseButton>
            <BaseButton :to="`${basePath}/products`" variant="ghost">
              {{ t('shop.cart.browse') }}
            </BaseButton>
          </div>
        </template>
      </BaseEmptyState>
    </div>

    <template v-else>
      <!-- Confirmation / header -->
      <section class="surface overflow-hidden">
        <div v-if="placed" class="border-b border-success-border bg-success-soft px-5 py-4 text-success-ink">
          <p class="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 class="size-5" aria-hidden="true" />
            {{ t('shop.order.placedTitle') }}
          </p>
          <p class="mt-1 text-sm opacity-90">
            {{ order.payment_method === 'online' && order.payment_status !== 'paid'
              ? t('shop.order.placedOnlineBody')
              : t('shop.order.placedBody') }}
          </p>
        </div>

        <div class="space-y-4 p-5">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="text-caption font-medium uppercase tracking-wide text-subtle">
                {{ t('shop.order.number') }}
              </p>
              <h1 class="mt-1 text-h2 font-semibold tracking-tight text-ink">
                {{ order.order_number }}
              </h1>
              <p v-if="order.placed_at" class="mt-1 text-sm text-muted">
                {{ t('shop.order.placedAt', { date: formatDateTime(order.placed_at) }) }}
              </p>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <BaseBadge :tone="statusTone(order.status)" dot>{{ statusLabel('order', order.status, order.status_label) }}</BaseBadge>
              <BaseBadge :tone="statusTone(order.payment_status)" dot>
                {{ statusLabel('payment', order.payment_status, order.payment_status_label) }}
              </BaseBadge>
            </div>
          </div>

          <div v-if="order.store" class="rounded-lg border border-line bg-surface-2 p-4">
            <p class="flex items-center gap-2 text-sm font-semibold text-ink">
              <ShoppingBag class="size-4 text-brand-ink" aria-hidden="true" />
              {{ order.store.name }}
            </p>
            <div class="mt-2 flex flex-wrap gap-4 text-sm">
              <a
                v-for="channel in contactChannels"
                :key="channel.key"
                :href="channel.href ?? undefined"
                class="inline-flex items-center gap-1.5 text-muted transition hover:text-ink"
              >
                <component :is="channel.icon" class="size-4" aria-hidden="true" />
                <span dir="ltr">{{ channel.label }}</span>
              </a>
              <a
                v-if="storefront.storefront?.settings.whatsapp_number"
                :href="`https://wa.me/${storefront.storefront.settings.whatsapp_number.replace(/[^0-9]/g, '')}`"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1.5 text-muted transition hover:text-ink"
              >
                <MessageCircle class="size-4" aria-hidden="true" />
                <span dir="ltr">{{ storefront.storefront.settings.whatsapp_number }}</span>
              </a>
            </div>
          </div>

          <div class="no-print flex flex-wrap items-center gap-2">
            <BaseButton variant="secondary" size="sm" :icon="copied ? CheckCircle2 : Copy" @click="copyLink">
              {{ copied ? t('shop.order.linkCopied') : t('shop.order.copyLink') }}
            </BaseButton>
            <p class="text-caption text-subtle">{{ t('shop.order.linkHint') }}</p>
          </div>
        </div>
      </section>

      <!-- Items -->
      <section class="surface mt-4 overflow-hidden">
        <h2 class="border-b border-line px-5 py-3 text-h4 font-semibold text-ink">
          {{ t('shop.order.items') }}
        </h2>

        <ul class="divide-y divide-line">
          <li
            v-for="(item, index) in order.items ?? []"
            :key="`${item.sku ?? item.name}-${index}`"
            class="flex items-start justify-between gap-4 px-5 py-3"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-ink">{{ item.name }}</p>
              <p class="mt-0.5 text-caption text-muted">
                <span v-if="item.sku" dir="ltr" class="me-2">{{ item.sku }}</span>
                {{ t('shop.order.quantityShort', { count: item.quantity }) }} ·
                {{ money(item.unit_price) }}
              </p>
            </div>
            <p class="shrink-0 text-sm font-semibold tabular-nums text-ink">
              {{ money(item.line_total) }}
            </p>
          </li>
        </ul>

        <dl class="space-y-2 border-t border-line px-5 py-4 text-sm">
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted">{{ t('shop.order.subtotal') }}</dt>
            <dd class="tabular-nums text-ink">{{ money(order.subtotal) }}</dd>
          </div>
          <div v-if="order.discount_total > 0" class="flex items-center justify-between gap-3">
            <dt class="text-muted">{{ t('shop.order.discount') }}</dt>
            <dd class="tabular-nums text-success-ink">−{{ money(order.discount_total) }}</dd>
          </div>
          <div v-if="order.tax_total > 0" class="flex items-center justify-between gap-3">
            <dt class="text-muted">{{ t('shop.order.tax') }}</dt>
            <dd class="tabular-nums text-ink">{{ money(order.tax_total) }}</dd>
          </div>
          <div class="flex items-center justify-between gap-3">
            <dt class="text-muted">{{ t('shop.order.delivery') }}</dt>
            <dd class="tabular-nums text-ink">
              {{ order.shipping_total > 0 ? money(order.shipping_total) : t('shop.order.free') }}
            </dd>
          </div>
          <div class="flex items-center justify-between gap-3 border-t border-line pt-2 text-base">
            <dt class="font-semibold text-ink">{{ t('shop.order.total') }}</dt>
            <dd class="font-semibold tabular-nums text-ink">{{ money(order.grand_total) }}</dd>
          </div>
        </dl>
      </section>

      <!-- Delivery and payment -->
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <section class="surface p-5">
          <h2 class="text-h4 font-semibold text-ink">{{ t('shop.order.deliveryAddress') }}</h2>
          <div class="mt-3 space-y-1 text-sm text-muted">
            <p v-if="order.customer_name" class="font-medium text-ink">{{ order.customer_name }}</p>
            <p v-if="order.customer_phone" dir="ltr">{{ order.customer_phone }}</p>
            <p v-if="order.customer_email" dir="ltr">{{ order.customer_email }}</p>
            <p v-for="(line, index) in addressLines" :key="index">{{ line }}</p>
            <p v-if="addressLines.length === 0">{{ t('shop.order.noAddress') }}</p>
          </div>
        </section>

        <section class="surface space-y-3 p-5">
          <h2 class="text-h4 font-semibold text-ink">{{ t('shop.order.payment') }}</h2>

          <div class="flex flex-wrap items-center gap-2">
            <p class="text-sm font-medium text-ink">
              {{ order.payment_method_label ?? t('shop.order.paymentUnknown') }}
            </p>
            <BaseBadge :tone="statusTone(order.payment_status)" dot>
              {{ statusLabel('payment', order.payment_status, order.payment_status_label) }}
            </BaseBadge>
          </div>

          <dl v-if="payment" class="space-y-1 text-caption text-muted">
            <div v-if="payment.provider_name" class="flex justify-between gap-3">
              <dt>{{ t('shop.order.paymentProvider') }}</dt>
              <dd class="text-ink">{{ payment.provider_name }}</dd>
            </div>
            <div v-if="payment.method_code" class="flex justify-between gap-3">
              <dt>{{ t('shop.order.paymentRail') }}</dt>
              <dd class="text-ink">{{ payment.method_code }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt>{{ t('shop.order.paymentAttempt') }}</dt>
              <dd class="text-ink">{{ payment.attempt_number }}</dd>
            </div>
            <div v-if="payment.reference" class="flex justify-between gap-3">
              <dt>{{ t('shop.order.paymentReference') }}</dt>
              <dd class="font-mono text-ink" dir="ltr">{{ payment.reference }}</dd>
            </div>
            <div class="flex justify-between gap-3">
              <dt>{{ t('shop.order.paymentAmount') }}</dt>
              <dd class="text-ink">{{ formatCurrency(payment.amount, payment.currency, { decimals: currencyDecimals }) }}</dd>
            </div>
          </dl>

          <p
            v-if="payment?.failure_reason"
            class="rounded-lg bg-danger-soft p-3 text-caption text-danger-ink"
          >
            {{ payment.failure_reason }}
          </p>

          <p
            v-if="paymentPending && order.payment_status !== 'paid'"
            class="rounded-lg bg-surface-2 p-3 text-caption text-muted"
          >
            {{ t('shop.order.paymentPendingNote') }}
          </p>

          <p
            v-if="order.payment_status === 'paid'"
            class="rounded-lg bg-success-soft p-3 text-caption text-success-ink"
          >
            {{ t('shop.order.paymentPaidNote') }}
          </p>

          <p
            v-if="order.payment_method === 'cod' && order.payment_status !== 'paid'"
            class="rounded-lg bg-surface-2 p-3 text-caption text-muted"
          >
            {{ t('shop.order.codNote') }}
          </p>

          <p
            v-if="bankInstructions"
            class="whitespace-pre-line rounded-lg bg-surface-2 p-3 text-caption text-muted"
          >
            {{ bankInstructions }}
          </p>

          <p
            v-if="order.payment_method === 'bank_transfer' && order.payment_status !== 'paid'"
            class="text-caption text-muted"
          >
            {{ t('shop.order.bankTransferNote') }}
          </p>

          <BaseAlert v-if="paymentError" tone="danger" dismissible @dismiss="paymentError = null">
            {{ paymentError }}
          </BaseAlert>

          <div v-if="canPayNow || canRetry" class="no-print space-y-3">
            <BaseSelect
              v-if="canRetry && retryMethodOptions.length > 1"
              v-model="retryMethodCode"
              :label="t('shop.order.paymentRail')"
              :options="retryMethodOptions"
            />

            <div class="flex flex-wrap gap-2">
              <BaseButton
                v-if="canPayNow"
                :icon="ExternalLink"
                @click="payNow"
              >
                {{ t('shop.order.payNow') }}
              </BaseButton>

              <BaseButton
                v-else
                :icon="RefreshCw"
                :loading="retrying"
                :disabled="retrying"
                @click="retryPayment"
              >
                {{ t('shop.order.retryPayment') }}
              </BaseButton>
            </div>

            <p class="text-caption text-subtle">{{ t('shop.order.paymentRedirectNote') }}</p>
          </div>
        </section>
      </div>

      <!-- Returns and exchanges -->
      <section
        v-if="order.status === 'delivered' || returns.length > 0"
        class="surface mt-4 overflow-hidden"
        :aria-label="t('shop.return.title')"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <div>
            <h2 class="text-h4 font-semibold text-ink">{{ t('shop.return.title') }}</h2>
            <p class="mt-0.5 text-caption text-muted">{{ t('shop.return.subtitle') }}</p>
          </div>

          <BaseButton
            v-if="canStartReturn"
            class="no-print"
            variant="secondary"
            size="sm"
            :icon="ArrowLeftRight"
            @click="openReturnForm"
          >
            {{ t('shop.return.open') }}
          </BaseButton>
        </div>

        <div class="space-y-4 px-5 py-4">
          <div v-if="returnsLoading" class="py-2">
            <BaseSkeleton :rows="2" height="h-5" />
          </div>

          <BaseAlert v-else-if="returnsError" tone="danger" dismissible @dismiss="returnsError = null">
            {{ returnsError }}
          </BaseAlert>

          <p
            v-else-if="returnEligibility && !returnEligibility.eligible && returns.length === 0"
            class="rounded-lg bg-surface-2 p-3 text-sm text-muted"
          >
            {{ returnReasonText(returnEligibility.reason) }}
          </p>

          <p
            v-else-if="returnEligibility?.eligible && returnEligibility.window_ends_at"
            class="text-caption text-subtle"
          >
            {{ t('shop.return.windowEnds', { date: formatDate(returnEligibility.window_ends_at) }) }}
            <template v-if="returnEligibility.requires_approval"> · {{ t('shop.return.requiresApproval') }}</template>
          </p>

          <ul v-if="returns.length > 0" class="divide-y divide-line rounded-lg border border-line">
            <li v-for="item in returns" :key="item.reference" class="space-y-1 px-4 py-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <p class="font-medium text-ink" dir="ltr">{{ item.reference }}</p>
                <BaseBadge :tone="statusTone(item.status)" dot>{{ statusLabel('return', item.status, item.status_label) }}</BaseBadge>
              </div>
              <p class="text-caption text-muted">
                {{ item.resolution_label }} · {{ item.reason_label }}
                <template v-if="item.requested_at"> · {{ formatDateTime(item.requested_at) }}</template>
              </p>
              <p v-if="item.refunded_total > 0" class="text-caption text-ink">
                {{ t('shop.return.refunded') }}: {{ formatCurrency(item.refunded_total, item.currency, { decimals: currencyDecimals }) }}
              </p>
              <p v-if="item.rejection_reason" class="text-caption text-danger-ink">{{ item.rejection_reason }}</p>
            </li>
          </ul>

          <form v-if="returnFormOpen" class="space-y-4 border-t border-line pt-4" @submit.prevent="submitPublicReturn">
            <BaseAlert v-if="returnSubmitError" tone="danger" dismissible @dismiss="returnSubmitError = null">
              {{ returnSubmitError }}
            </BaseAlert>

            <div class="grid gap-3 sm:grid-cols-2">
              <BaseSelect
                v-if="returnEligibility?.allow_exchanges"
                v-model="returnResolution"
                :label="t('shop.return.resolution')"
                :options="returnResolutionOptions"
              />

              <BaseSelect
                v-model="returnReason"
                :label="t('shop.return.reason')"
                :options="returnReasonOptions"
              />
            </div>

            <BaseTextarea
              v-model="returnDescription"
              :label="t('shop.return.description')"
              :hint="t('shop.return.descriptionHint')"
              :rows="3"
            />

            <div class="space-y-3">
              <p class="text-sm font-medium text-ink">{{ t('shop.return.items') }}</p>

              <div
                v-for="line in returnEligibleLines"
                :key="line.order_item_id"
                class="grid gap-3 border-b border-line pb-3 sm:grid-cols-12 sm:items-end"
              >
                <div class="sm:col-span-6">
                  <p class="text-sm font-medium text-ink">{{ line.name }}</p>
                  <p v-if="line.sku" class="text-caption text-subtle" dir="ltr">{{ line.sku }}</p>
                  <p class="mt-0.5 text-caption text-muted">
                    {{ formatCurrency(line.unit_price, order.currency, { decimals: currencyDecimals }) }}
                    · {{ t('shop.order.quantityShort', { count: line.returnable_quantity }) }}
                  </p>
                </div>

                <div class="sm:col-span-3">
                  <BaseInput
                    :model-value="String(returnQuantities[line.order_item_id] ?? 0)"
                    type="number"
                    min="0"
                    :max="line.returnable_quantity"
                    :label="t('shop.return.quantity')"
                    @update:model-value="setReturnQuantity(line, $event)"
                  />
                </div>

                <div
                  v-if="isReturnExchange && (returnQuantities[line.order_item_id] ?? 0) > 0"
                  class="sm:col-span-3"
                >
                  <BaseSelect
                    v-model="returnReplacements[line.order_item_id]!.variant"
                    :label="t('returns.createReplacement')"
                    :options="returnReplacementOptions"
                    :loading="returnProductsLoading"
                  />
                  <BaseInput
                    :model-value="String(returnReplacements[line.order_item_id]!.quantity)"
                    class="mt-2"
                    type="number"
                    min="1"
                    :label="t('shop.return.quantity')"
                    @update:model-value="setReturnReplacementQuantity(line, $event)"
                  />
                </div>
              </div>
            </div>

            <div class="no-print flex flex-wrap justify-end gap-2">
              <BaseButton variant="secondary" size="sm" @click="returnFormOpen = false">
                {{ t('shop.return.cancel') }}
              </BaseButton>
              <BaseButton type="submit" size="sm" :loading="returnSubmitting">
                {{ t('shop.return.submit') }}
              </BaseButton>
            </div>
          </form>
        </div>
      </section>

      <div class="no-print mt-6 flex flex-wrap items-center justify-between gap-3">
        <RouterLink
          :to="`${basePath}/track`"
          class="inline-flex items-center gap-1.5 text-sm font-medium text-brand-ink hover:underline"
        >
          {{ t('shop.order.trackAnother') }}
        </RouterLink>

        <p
          v-if="recentOrderCount > 1"
          class="text-caption text-subtle"
        >
          {{ t('shop.order.recentSaved') }}
        </p>
      </div>
    </template>
  </div>
</template>
