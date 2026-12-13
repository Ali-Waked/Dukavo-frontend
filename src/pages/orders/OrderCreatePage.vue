<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Plus, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { createOrder, type OrderPayload } from '@/services/orderService'
import { fetchCustomers } from '@/services/customerService'
import { fetchProducts } from '@/services/productService'
import { fetchStores } from '@/services/storeService'
import type { Customer } from '@/types/commerce'
import type { Product, ProductVariant, Store } from '@/types/catalogue'

/**
 * Manual order capture for phone, walk-in and marketplace-exception orders.
 *
 * The form never sends a price: it names a variant and a quantity, and the
 * server prices the line from the catalogue. The submit carries a client
 * idempotency key so a double-click or a retried request returns the same order
 * instead of reserving the same stock twice.
 */

const router = useRouter()
const { t } = useI18n()
const toast = useToast()

const stores = ref<Store[]>([])
const products = ref<Product[]>([])
const customers = ref<Customer[]>([])

const loadingStores = ref(true)
const loadingProducts = ref(false)
const submitting = ref(false)
const error = ref<string | null>(null)

const storeId = ref('')
const customerId = ref('')
const customerName = ref('')
const customerPhone = ref('')
const customerEmail = ref('')
const paymentMethod = ref<string>('cod')
const notes = ref('')

const addressLine = ref('')
const addressCity = ref('')
const addressCountry = ref('')

interface OrderLine {
  key: number
  productId: string
  variantId: string
  /** Kept as the input's string value; parsed only when validating/submitting. */
  quantity: string
}

let lineSequence = 0

function makeLine(): OrderLine {
  lineSequence += 1
  return { key: lineSequence, productId: '', variantId: '', quantity: '1' }
}

const lines = ref<OrderLine[]>([makeLine()])

const storeOptions = computed(() =>
  stores.value.map((entry) => ({ value: String(entry.id), label: entry.name })),
)

const customerOptions = computed(() => [
  { value: '', label: t('orders.createGuest') },
  ...customers.value.map((entry) => ({
    value: String(entry.id),
    label: entry.phone ? `${entry.name} · ${entry.phone}` : entry.name,
  })),
])

const paymentOptions = computed(() => [
  { value: 'cod', label: t('orders.paymentMethod.cod') },
  { value: 'bank_transfer', label: t('orders.paymentMethod.bank_transfer') },
])

const productOptions = computed(() =>
  products.value.map((entry) => ({
    value: String(entry.id),
    label: entry.sku ? `${entry.name} · ${entry.sku}` : entry.name,
  })),
)

function variantsFor(productId: string): ProductVariant[] {
  const product = products.value.find((entry) => String(entry.id) === productId)
  return product?.variants ?? []
}

function variantOptions(line: OrderLine): Array<{ value: string; label: string }> {
  return variantsFor(line.productId).map((variant) => ({
    value: String(variant.id),
    label: variant.sku ? `${variant.name} · ${variant.sku}` : variant.name,
  }))
}

function addLine(): void {
  lines.value.push(makeLine())
}

function removeLine(key: number): void {
  lines.value = lines.value.filter((line) => line.key !== key)
}

/**
 * Keep each line's variant aligned with its product. A product change that
 * leaves a stale variant would send a combination the server rejects, so the
 * default (or first) variant is selected automatically.
 */
watch(
  lines,
  (list) => {
    for (const line of list) {
      if (!line.productId) {
        line.variantId = ''
        continue
      }

      const variants = variantsFor(line.productId)
      const stillValid = variants.some((variant) => String(variant.id) === line.variantId)

      if (!stillValid) {
        const fallback = variants.find((variant) => variant.is_default) ?? variants[0]
        line.variantId = fallback ? String(fallback.id) : ''
      }
    }
  },
  { deep: true },
)

function messageOf(caught: unknown): string {
  if (caught instanceof ApiError) {
    return caught.isNetworkError ? t('auth.networkError') : caught.message || t('error.title')
  }
  return t('error.title')
}

async function loadStores(): Promise<void> {
  loadingStores.value = true
  try {
    stores.value = await fetchStores()
    const preferred = stores.value.find((entry) => entry.is_default) ?? stores.value[0]
    storeId.value = preferred ? String(preferred.id) : ''
  } catch (caught) {
    error.value = messageOf(caught)
  } finally {
    loadingStores.value = false
  }
}

async function loadProducts(): Promise<void> {
  if (!storeId.value) {
    products.value = []
    return
  }

  loadingProducts.value = true
  try {
    const result = await fetchProducts({
      store_id: Number(storeId.value),
      status: 'active',
      per_page: 100,
    })
    products.value = result.data
  } catch {
    products.value = []
  } finally {
    loadingProducts.value = false
  }
}

async function loadCustomers(): Promise<void> {
  try {
    const result = await fetchCustomers({
      per_page: 100,
      ...(storeId.value ? { store_id: Number(storeId.value) } : {}),
    })
    customers.value = result.data
  } catch {
    customers.value = []
  }
}

watch(storeId, () => {
  customerId.value = ''
  lines.value = [makeLine()]
  void loadProducts()
  void loadCustomers()
})

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `order-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function validate(): string | null {
  if (!storeId.value) return t('orders.createNeedsStore')

  const usable = lines.value.filter((line) => line.variantId !== '')

  if (usable.length === 0) return t('orders.createNeedsItem')

  if (usable.some((line) => !Number.isInteger(Number(line.quantity)) || Number(line.quantity) < 1)) {
    return t('orders.createInvalidQuantity')
  }

  return null
}

async function submit(): Promise<void> {
  error.value = null

  const problem = validate()
  if (problem) {
    error.value = problem
    return
  }

  const address = {
    line_one: addressLine.value.trim(),
    city: addressCity.value.trim(),
    country: addressCountry.value.trim().toUpperCase(),
  }

  const hasAddress = Object.values(address).some((value) => value !== '')

  const payload: OrderPayload = {
    store_id: Number(storeId.value),
    customer_id: customerId.value ? Number(customerId.value) : null,
    customer_name: customerName.value.trim() || null,
    customer_phone: customerPhone.value.trim() || null,
    customer_email: customerEmail.value.trim() || null,
    payment_method: paymentMethod.value as 'cod' | 'bank_transfer',
    notes: notes.value.trim() || null,
    shipping_address: hasAddress ? address : null,
    items: lines.value
      .filter((line) => line.variantId !== '')
      .map((line) => ({
        product_variant_id: Number(line.variantId),
        quantity: Number(line.quantity),
      })),
  }

  submitting.value = true
  try {
    const order = await createOrder(payload, idempotencyKey())
    toast.success(t('orders.createSuccess', { number: order.order_number }))
    await router.push({ name: 'orders.show', params: { orderNumber: order.order_number } })
  } catch (caught) {
    error.value = messageOf(caught)
  } finally {
    submitting.value = false
  }
}

onMounted(async () => {
  await loadStores()
  await Promise.all([loadProducts(), loadCustomers()])
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('orders.createTitle')" :description="t('orders.createSubtitle')">
      <template #actions>
        <BaseButton variant="secondary" to="/orders">
          {{ t('orders.backToList') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>

    <form class="space-y-5" @submit.prevent="submit">
      <section class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('orders.createStore') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('orders.createStoreHint') }}</p>

        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="storeId"
            :label="t('orders.createStore')"
            :options="storeOptions"
            :loading="loadingStores"
            required
          />

          <BaseSelect
            v-model="customerId"
            :label="t('orders.createCustomer')"
            :options="customerOptions"
            :hint="t('orders.createCustomerHint')"
          />

          <BaseInput v-model="customerName" :label="t('orders.createCustomerName')" />
          <BaseInput v-model="customerPhone" type="tel" :label="t('common.phone')" />
          <BaseInput v-model="customerEmail" type="email" :label="t('common.email')" />

          <BaseSelect
            v-model="paymentMethod"
            :label="t('orders.createPaymentMethod')"
            :options="paymentOptions"
          />
        </div>
      </section>

      <section class="surface p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-h4 font-semibold text-ink">{{ t('orders.createLineItems') }}</h2>
          <BaseButton type="button" variant="secondary" size="sm" :icon="Plus" @click="addLine">
            {{ t('orders.createAddItem') }}
          </BaseButton>
        </div>

        <p v-if="!loadingProducts && productOptions.length === 0" class="mt-4 text-sm text-muted">
          {{ t('orders.createNoProducts') }}
        </p>

        <div v-else class="mt-4 space-y-3">
          <div
            v-for="line in lines"
            :key="line.key"
            class="grid items-end gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_8rem_auto]"
          >
            <BaseSelect
              v-model="line.productId"
              :label="t('orders.createProduct')"
              :placeholder="t('orders.createSelectProduct')"
              :options="productOptions"
              :loading="loadingProducts"
            />

            <BaseSelect
              v-model="line.variantId"
              :label="t('orders.createVariant')"
              :options="variantOptions(line)"
              :disabled="!line.productId"
            />

            <BaseInput
              v-model="line.quantity"
              type="number"
              inputmode="numeric"
              min="1"
              step="1"
              :label="t('common.quantity')"
            />

            <BaseButton
              type="button"
              variant="ghost"
              :icon="Trash2"
              :disabled="lines.length === 1"
              :aria-label="t('orders.createRemoveItem')"
              :title="t('orders.createRemoveItem')"
              @click="removeLine(line.key)"
            />
          </div>
        </div>
      </section>

      <section class="surface p-5">
        <h2 class="text-h4 font-semibold text-ink">{{ t('orders.createShipping') }}</h2>

        <div class="mt-4 grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="addressLine" :label="t('orders.createAddressLine')" />
          <BaseInput v-model="addressCity" :label="t('orders.createCity')" />
          <BaseInput v-model="addressCountry" :label="t('orders.createCountry')" />
        </div>

        <div class="mt-4">
          <BaseTextarea v-model="notes" :label="t('orders.createNotes')" :rows="3" />
        </div>
      </section>

      <div class="flex justify-end gap-3">
        <BaseButton variant="secondary" to="/orders">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton type="submit" :loading="submitting">
          {{ t('orders.createSubmit') }}
        </BaseButton>
      </div>
    </form>
  </div>
</template>
