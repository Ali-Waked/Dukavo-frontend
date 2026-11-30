<template>
  <div class="space-y-6">
    <section class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-6">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 class="text-lg font-medium text-gray-900 dark:text-gray-100">{{ t('dataExports.newTitle') }}</h2>
          <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataExports.newHint') }}</p>
        </div>
        <button
          v-if="canCreate && wizardStep !== 1"
          type="button"
          class="inline-flex items-center rounded-lg border border-brand-300 px-3 py-2 text-sm font-medium text-brand-800 hover:bg-brand-50 dark:border-brand-700 dark:text-brand-200 dark:hover:bg-brand-900/30"
          @click="startNew"
        >{{ t('dataExports.newExport') }}</button>
      </div>

      <div class="mt-4 flex flex-wrap gap-2 text-xs" aria-label="Export wizard steps">
        <span
          v-for="(label, idx) in wizardSteps"
          :key="label"
          class="inline-flex items-center gap-2 rounded-full px-2.5 py-1"
          :class="idx + 1 === wizardStep
            ? 'bg-brand-100 text-brand-900 dark:bg-brand-900/40 dark:text-brand-100'
            : idx + 1 < wizardStep
              ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200'
              : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'"
        >
          <span class="font-semibold">{{ idx + 1 }}</span> {{ label }}
        </span>
      </div>

      <p v-if="error" role="alert" class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ error }}</p>
      <p v-if="info" role="status" aria-live="polite" class="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">{{ info }}</p>

      <div v-if="wizardStep === 1" class="mt-6 space-y-4">
        <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataExports.step1Title') }}</h3>
        <fieldset>
          <legend class="sr-only">{{ t('dataExports.stepType') }}</legend>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <button
              v-for="type in exportTypes"
              :key="type.value"
              type="button"
              :aria-pressed="form.type === type.value"
              :disabled="!type.allowed"
              class="rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-50"
              :class="form.type === type.value
                ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30'
                : 'border-gray-200 hover:border-gray-300 dark:border-gray-800 dark:hover:border-gray-700'"
              @click="selectType(type.value, type.allowed)"
            >
              <div class="font-medium">{{ t(type.labelKey) }}</div>
              <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t(type.hintKey) }}</div>
              <div v-if="!type.allowed" class="mt-1 text-xs text-amber-700 dark:text-amber-300">{{ t('dataExports.noPermission') }}</div>
            </button>
          </div>
        </fieldset>
        <p v-if="!allowedSelected" role="alert" class="text-sm text-amber-700 dark:text-amber-300">{{ t('dataExports.pleaseSelectType') }}</p>
        <p v-if="loadingSchema" class="text-sm text-gray-500" role="status">{{ t('dataExports.loadingSchema') }}</p>
        <div class="flex justify-end">
          <button
            type="button"
            class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
            :disabled="!allowedSelected || loadingSchema || !schema"
            @click="goNext"
          >{{ t('dataExports.continue') }}</button>
        </div>
      </div>

      <div v-else-if="wizardStep === 2 && schema" class="mt-6 space-y-6">
        <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataExports.step2Title') }}</h3>
        <p v-if="!schemaFormats.length" role="alert" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ t('dataExports.noFormats') }}</p>
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-model="form.format" :label="t('dataExports.format')" :hint="t('dataExports.formatHint')" :options="formatOptions" />
          <label class="block">
            <span class="text-sm font-medium">{{ t('dataExports.storeContext') }}</span>
            <input v-model="form.storeIdInput" type="text" inputmode="numeric" :placeholder="t('dataExports.storePlaceholder')" class="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-700 dark:bg-gray-900" />
            <span class="mt-1 block text-xs text-gray-500">{{ t('dataExports.storeHint') }}</span>
          </label>
        </div>

        <fieldset v-if="schema.filters.includes('search')">
          <legend class="text-sm font-medium">{{ t('dataExports.search') }}</legend>
          <input v-model="form.search" type="search" :placeholder="t('dataExports.searchPlaceholder')" class="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-700 dark:bg-gray-900" />
        </fieldset>

        <div v-if="statusOptions.length || paymentStatusOptions.length || hasBooleanFilter" class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-if="statusOptions.length" v-model="form.status" :label="t('dataExports.status')" :options="statusSelectOptions" />
          <BaseSelect v-if="paymentStatusOptions.length" v-model="form.paymentStatus" :label="t('dataExports.paymentStatus')" :options="paymentStatusSelectOptions" />
          <label v-if="schema.filters.includes('low_stock')" class="flex items-center gap-2 pt-6">
            <input v-model="form.lowStock" type="checkbox" class="rounded border-gray-300" />
            <span class="text-sm font-medium">{{ t('dataExports.lowStockOnly') }}</span>
          </label>
          <label v-else-if="schema.filters.includes('is_active')" class="flex items-center gap-2 pt-6">
            <input v-model="form.activeOnly" type="checkbox" class="rounded border-gray-300" />
            <span class="text-sm font-medium">{{ t('dataExports.activeOnly') }}</span>
          </label>
        </div>

        <div v-if="dateFilterKeys.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label v-for="filter in dateFilterKeys" :key="filter.key">
            <span class="text-sm font-medium">{{ t(filter.labelKey) }}</span>
            <input v-model="form[filter.field]" type="date" :aria-describedby="`${filter.field}-hint`" class="mt-1 block w-full rounded-md border-gray-300 text-sm dark:border-gray-700 dark:bg-gray-900" />
            <span :id="`${filter.field}-hint`" class="mt-1 block text-xs text-gray-500">{{ t('dataExports.dateHint') }}</span>
          </label>
        </div>

        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="wizardStep = 1">{{ t('dataExports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50" :disabled="!schemaFormats.includes(form.format)" @click="goNext">{{ t('dataExports.continue') }}</button>
        </div>
      </div>

      <div v-else-if="wizardStep === 3 && schema" class="mt-6 space-y-4">
        <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataExports.step3Title') }}</h3>
        <p class="text-xs text-gray-500">{{ t('dataExports.columnsHint') }}</p>
        <fieldset>
          <legend class="sr-only">{{ t('dataExports.columns') }}</legend>
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <label v-for="column in schema.columns" :key="column.key" class="flex items-center gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm dark:border-gray-800">
              <input v-model="form.columns" type="checkbox" :value="column.key" class="rounded border-gray-300" />
              <span>{{ column.label }}</span>
            </label>
          </div>
        </fieldset>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="busy" @click="resetColumns">{{ t('dataExports.resetColumns') }}</button>
          <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="busy" @click="selectAllColumns">{{ t('dataExports.selectAll') }}</button>
          <span class="text-xs text-gray-500">{{ t('dataExports.selectedCount', { count: form.columns.length }) }}</span>
        </div>
        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="wizardStep = 2">{{ t('dataExports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50" :disabled="!form.columns.length" @click="goNext">{{ t('dataExports.continue') }}</button>
        </div>
      </div>

      <div v-else-if="wizardStep === 4 && schema" class="mt-6 space-y-4">
        <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataExports.step4Title') }}</h3>
        <p class="rounded-lg border border-gray-200 p-3 text-sm text-gray-700 dark:border-gray-800 dark:text-gray-300">{{ t('dataExports.reviewSummary', { type: typeLabel(form.type), format: form.format.toUpperCase(), columns: form.columns.length }) }}</p>
        <label class="flex items-start gap-2 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-900/20 dark:text-brand-100">
          <input v-model="generateConfirmed" type="checkbox" class="mt-0.5 rounded border-brand-300" />
          <span>{{ t('dataExports.confirmGenerate') }}</span>
        </label>

        <div v-if="activeOperation" class="rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{{ t('dataExports.activeOperation') }}: <strong>{{ statusLabel(activeOperation.status) }}</strong></span>
            <span>{{ t('dataExports.progressLabel', { percent: activeProgressPercent }) }}</span>
          </div>
          <div class="mt-2 h-2 w-full overflow-hidden rounded bg-gray-200 dark:bg-gray-800" role="progressbar" :aria-valuenow="activeProgressPercent" aria-valuemin="0" aria-valuemax="100" :aria-label="t('dataExports.progressLabel', { percent: activeProgressPercent })">
            <div class="h-full bg-brand-700 transition-all" :style="{ width: activeProgressPercent + '%' }"></div>
          </div>
          <button
            v-if="canDownload(activeOperation)"
            type="button"
            class="mt-3 rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
            :disabled="busy"
            @click="download(activeOperation)"
          >{{ t('dataExports.download') }}</button>
        </div>

        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" :disabled="busy" @click="wizardStep = 3">{{ t('dataExports.back') }}</button>
          <button
            type="button"
            class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50"
            :disabled="busy || !canGenerate"
            @click="createExport"
          >{{ busy ? t('dataExports.generating') : t('dataExports.generate') }}</button>
        </div>
      </div>
    </section>

    <section class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-6">
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-lg font-medium">{{ t('dataExports.historyTitle') }}</h2>
        <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" @click="loadHistory">{{ t('dataExports.refreshHistory') }}</button>
      </div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <caption class="sr-only">{{ t('dataExports.historyTitle') }}</caption>
          <thead class="bg-gray-50 dark:bg-gray-900/50">
            <tr class="text-left text-xs uppercase tracking-wide text-gray-500">
              <th scope="col" class="px-3 py-2">{{ t('dataExports.typeColumn') }}</th>
              <th scope="col" class="px-3 py-2">{{ t('dataExports.format') }}</th>
              <th scope="col" class="px-3 py-2">{{ t('common.status') }}</th>
              <th scope="col" class="px-3 py-2">{{ t('dataExports.rowsColumn') }}</th>
              <th scope="col" class="px-3 py-2">{{ t('dataExports.createdColumn') }}</th>
              <th scope="col" class="px-3 py-2">{{ t('dataExports.expiresColumn') }}</th>
              <th scope="col" class="px-3 py-2"><span class="sr-only">{{ t('dataExports.actions') }}</span></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
            <tr v-for="op in history" :key="op.id">
              <td class="px-3 py-2">{{ typeLabel(op.type) }}</td>
              <td class="px-3 py-2 uppercase">{{ op.options?.format || 'csv' }}</td>
              <td class="px-3 py-2"><span class="rounded px-2 py-0.5 text-xs" :class="statusBadge(op.status)">{{ statusLabel(op.status) }}</span></td>
              <td class="px-3 py-2 text-xs">{{ op.total_rows ?? 0 }}</td>
              <td class="px-3 py-2 text-xs">{{ formatDate(op.created_at) }}</td>
              <td class="px-3 py-2 text-xs">{{ formatDate(op.expires_at) }}</td>
              <td class="px-3 py-2 text-right">
                <button
                  v-if="canDownload(op)"
                  type="button"
                  class="text-brand-700 hover:underline disabled:opacity-50"
                  :disabled="busy"
                  @click="download(op)"
                >{{ t('dataExports.download') }}</button>
                <span v-else-if="op.status === 'expired'" class="text-xs text-gray-500">{{ t('dataExports.expiredLabel') }}</span>
                <span v-else class="text-xs text-gray-400">—</span>
              </td>
            </tr>
            <tr v-if="!history.length">
              <td colspan="7" class="px-3 py-6 text-center text-gray-500">{{ t('dataExports.noHistory') }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  dataExportService,
  type DataExportFormat,
  type DataExportOperation,
  type DataExportType,
  type ExportSchema,
} from '@/services/dataImportService'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import type { MessageKey } from '@/i18n'
import BaseSelect from '@/components/ui/BaseSelect.vue'

const { t, locale } = useI18n()
const auth = useAuthStore()

const canCreate = computed(() => auth.can('data_export.create'))
const canDownloadPermission = computed(() => auth.can('data_export.download'))

const wizardSteps = computed(() => [
  t('dataExports.steps.type'),
  t('dataExports.steps.filters'),
  t('dataExports.steps.columns'),
  t('dataExports.steps.review'),
])

const exportTypes = computed<Array<{
  value: DataExportType
  labelKey: MessageKey
  hintKey: MessageKey
  permission: string
  allowed: boolean
}>>(() => [
  { value: 'products', labelKey: 'dataExports.type.products', hintKey: 'dataExports.type.productsHint', permission: 'products.view', allowed: auth.can('products.view') },
  { value: 'product_variants', labelKey: 'dataExports.type.productVariants', hintKey: 'dataExports.type.productVariantsHint', permission: 'products.view', allowed: auth.can('products.view') },
  { value: 'categories', labelKey: 'dataExports.type.categories', hintKey: 'dataExports.type.categoriesHint', permission: 'categories.view', allowed: auth.can('categories.view') },
  { value: 'inventory', labelKey: 'dataExports.type.inventory', hintKey: 'dataExports.type.inventoryHint', permission: 'inventory.view', allowed: auth.can('inventory.view') },
  { value: 'customers', labelKey: 'dataExports.type.customers', hintKey: 'dataExports.type.customersHint', permission: 'customers.view', allowed: auth.can('customers.view') },
  { value: 'orders', labelKey: 'dataExports.type.orders', hintKey: 'dataExports.type.ordersHint', permission: 'orders.view', allowed: auth.can('orders.view') },
])

const form = reactive({
  type: 'products' as DataExportType,
  format: 'csv' as DataExportFormat,
  columns: [] as string[],
  storeIdInput: '',
  search: '',
  status: '',
  paymentStatus: '',
  lowStock: false,
  activeOnly: false,
  createdFrom: '',
  createdTo: '',
  placedFrom: '',
  placedTo: '',
})

const wizardStep = ref(1)
const schema = ref<ExportSchema | null>(null)
const loadingSchema = ref(false)
const busy = ref(false)
const generateConfirmed = ref(false)
const error = ref('')
const info = ref('')
const history = ref<DataExportOperation[]>([])
const activeOperation = ref<DataExportOperation | null>(null)
let pollTimer: number | undefined

const allowedSelected = computed(() => exportTypes.value.find((type) => type.value === form.type)?.allowed ?? false)
const schemaFormats = computed<DataExportFormat[]>(() => schema.value?.formats?.length ? schema.value.formats : ['csv'])
const formatOptions = computed(() => schemaFormats.value.map((value) => ({ value, label: value.toUpperCase() })))

const statusOptions = computed(() => {
  if (!schema.value) return []
  if (schema.value.type === 'products') return ['draft', 'active', 'archived']
  if (schema.value.type === 'customers') return ['active', 'inactive']
  if (schema.value.type === 'orders') return ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']
  return []
})

const paymentStatusOptions = computed(() => {
  if (!schema.value || schema.value.type !== 'orders') return []
  return ['unpaid', 'partially_paid', 'paid', 'refunded']
})

const dateFilterKeys = computed(() => [
  { key: 'created_from', field: 'createdFrom' as const, labelKey: 'dataExports.createdFrom' as MessageKey },
  { key: 'created_to', field: 'createdTo' as const, labelKey: 'dataExports.createdTo' as MessageKey },
  { key: 'placed_from', field: 'placedFrom' as const, labelKey: 'dataExports.placedFrom' as MessageKey },
  { key: 'placed_to', field: 'placedTo' as const, labelKey: 'dataExports.placedTo' as MessageKey },
].filter((item) => schema.value?.filters.includes(item.key)))

const statusSelectOptions = computed(() => [
  { value: '', label: t('dataExports.anyStatus') },
  ...statusOptions.value.map((value) => ({ value, label: value })),
])
const paymentStatusSelectOptions = computed(() => [
  { value: '', label: t('dataExports.anyStatus') },
  ...paymentStatusOptions.value.map((value) => ({ value, label: value })),
])

const hasBooleanFilter = computed(() =>
  !!schema.value && (schema.value.filters.includes('low_stock') || schema.value.filters.includes('is_active')),
)

const canGenerate = computed(() => canCreate.value
  && !!schema.value
  && schemaFormats.value.includes(form.format)
  && form.columns.length > 0
  && generateConfirmed.value)

const activeProgressPercent = computed(() => {
  const reported = Number((activeOperation.value?.progress as { percent?: unknown } | null)?.percent)
  if (Number.isFinite(reported) && reported >= 0) return Math.min(100, Math.round(reported))
  return ['queued', 'processing'].includes(activeOperation.value?.status || '') ? 10 : 0
})

watch(() => locale.value, () => {
  if (schema.value) void loadSchema()
})

function selectType(type: DataExportType, allowed: boolean): void {
  if (!allowed) return
  form.type = type
  void loadSchema()
}

function goNext(): void {
  error.value = ''
  if (wizardStep.value === 1) {
    if (!allowedSelected.value || !schema.value) return
    wizardStep.value = 2
    return
  }
  if (wizardStep.value === 2) {
    if (!schema.value || !schemaFormats.value.includes(form.format)) return
    wizardStep.value = 3
    return
  }
  if (wizardStep.value === 3) {
    if (!form.columns.length) return
    wizardStep.value = 4
  }
}

async function loadSchema(): Promise<void> {
  const active = exportTypes.value.find((type) => type.value === form.type)
  if (!active?.allowed) {
    schema.value = null
    return
  }

  loadingSchema.value = true
  error.value = ''
  try {
    const result = await dataExportService.schema(form.type, locale.value === 'ar' ? 'ar' : 'en')
    schema.value = result
    form.columns = [...result.default_columns]
    if (!result.formats?.includes(form.format)) {
      form.format = result.formats?.[0] ?? 'csv'
    }
    form.status = ''
    form.paymentStatus = ''
    form.search = ''
    form.storeIdInput = ''
    form.lowStock = false
    form.activeOnly = false
    form.createdFrom = ''
    form.createdTo = ''
    form.placedFrom = ''
    form.placedTo = ''
    generateConfirmed.value = false
  } catch (e) {
    schema.value = null
    setError(e)
  } finally {
    loadingSchema.value = false
  }
}

function resetColumns(): void {
  if (schema.value) form.columns = [...schema.value.default_columns]
}

function selectAllColumns(): void {
  if (schema.value) form.columns = schema.value.columns.map((column) => column.key)
}

function buildFilters(): Record<string, unknown> {
  const filters: Record<string, unknown> = {}
  const storeId = form.storeIdInput.trim() ? Number(form.storeIdInput.trim()) : undefined

  if (schema.value?.filters.includes('search') && form.search.trim()) filters.search = form.search.trim()
  if (schema.value?.filters.includes('status') && form.status) filters.status = form.status
  if (schema.value?.filters.includes('payment_status') && form.paymentStatus) filters.payment_status = form.paymentStatus
  if (schema.value?.filters.includes('low_stock')) filters.low_stock = form.lowStock
  if (schema.value?.filters.includes('is_active')) filters.is_active = form.activeOnly
  if (schema.value?.filters.includes('created_from') && form.createdFrom) filters.created_from = form.createdFrom
  if (schema.value?.filters.includes('created_to') && form.createdTo) filters.created_to = form.createdTo
  if (schema.value?.filters.includes('placed_from') && form.placedFrom) filters.placed_from = form.placedFrom
  if (schema.value?.filters.includes('placed_to') && form.placedTo) filters.placed_to = form.placedTo
  if (storeId !== undefined) filters.store_id = storeId

  return filters
}

async function createExport(): Promise<void> {
  if (!schema.value || !canGenerate.value) return
  error.value = ''
  info.value = ''
  busy.value = true
  try {
    const storeId = form.storeIdInput.trim() ? Number(form.storeIdInput.trim()) : undefined
    activeOperation.value = await dataExportService.create({
      type: form.type,
      format: form.format,
      columns: form.columns,
      filters: buildFilters(),
      store_id: storeId,
      locale: locale.value === 'ar' ? 'ar' : 'en',
    })
    info.value = t('dataExports.createdInfo')
    await loadHistory()
    startPolling()
  } catch (e) {
    setError(e)
  } finally {
    busy.value = false
  }
}

async function download(operation: DataExportOperation): Promise<void> {
  error.value = ''
  busy.value = true
  try {
    await dataExportService.download(operation)
    info.value = t('dataExports.downloadedInfo')
  } catch (e) {
    setError(e)
  } finally {
    busy.value = false
  }
}

function canDownload(operation: DataExportOperation): boolean {
  return canDownloadPermission.value
    && operation.status === 'completed'
    && (!operation.expires_at || new Date(operation.expires_at).getTime() > Date.now())
}

async function loadHistory(): Promise<void> {
  try {
    const result = await dataExportService.list({ per_page: 20 })
    history.value = result.data || []
    if (history.value.some((op) => ['queued', 'processing'].includes(op.status))) startPolling()
  } catch {
    /* history is non-critical */
  }
}

async function poll(): Promise<void> {
  const running = history.value.filter((op) => ['queued', 'processing'].includes(op.status))
  if (!running.length) {
    stopPolling()
    return
  }

  try {
    const updated = await Promise.all(running.map((op) => dataExportService.get(op.id)))
    const byId = new Map(updated.map((op) => [op.id, op]))
    history.value = history.value.map((op) => byId.get(op.id) ?? op)
    if (activeOperation.value) {
      activeOperation.value = byId.get(activeOperation.value.id) ?? activeOperation.value
    }
    if (!history.value.some((op) => ['queued', 'processing'].includes(op.status))) stopPolling()
  } catch {
    /* keep polling on transient errors */
  }
}

function startPolling(): void {
  stopPolling()
  pollTimer = window.setInterval(poll, 3000)
}

function stopPolling(): void {
  if (pollTimer) {
    clearInterval(pollTimer)
    pollTimer = undefined
  }
}

function startNew(): void {
  stopPolling()
  wizardStep.value = 1
  activeOperation.value = null
  generateConfirmed.value = false
  error.value = ''
  info.value = ''
  form.columns = []
  form.storeIdInput = ''
  form.search = ''
  form.status = ''
  form.paymentStatus = ''
  form.lowStock = false
  form.activeOnly = false
  form.createdFrom = ''
  form.createdTo = ''
  form.placedFrom = ''
  form.placedTo = ''
}

function typeLabel(type?: string): string {
  switch (type) {
    case 'products': return t('dataExports.type.products')
    case 'product_variants': return t('dataExports.type.productVariants')
    case 'categories': return t('dataExports.type.categories')
    case 'inventory': return t('dataExports.type.inventory')
    case 'customers': return t('dataExports.type.customers')
    case 'orders': return t('dataExports.type.orders')
    default: return type || '—'
  }
}

function statusLabel(status?: string): string {
  switch (status) {
    case 'requested': return t('dataExports.status.requested')
    case 'queued': return t('dataExports.status.queued')
    case 'processing': return t('dataExports.status.processing')
    case 'completed': return t('dataExports.status.completed')
    case 'completed_with_errors': return t('dataExports.status.completedWithErrors')
    case 'failed': return t('dataExports.status.failed')
    case 'expired': return t('dataExports.status.expired')
    case 'cancelled': return t('dataExports.status.cancelled')
    default: return status || '—'
  }
}

function statusBadge(status?: string): string {
  switch (status) {
    case 'completed': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200'
    case 'completed_with_errors': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200'
    case 'failed': case 'cancelled': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200'
    case 'expired': return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
    case 'queued': case 'processing': case 'requested': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200'
    default: return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
  }
}

function formatDate(value?: string | null): string {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString(locale.value === 'ar' ? 'ar' : 'en')
  } catch {
    return value
  }
}

function setError(e: unknown): void {
  const anyErr = e as { response?: { data?: { message?: string } }; message?: string }
  error.value = anyErr?.response?.data?.message || anyErr?.message || t('dataExports.genericError')
}

defineExpose({ startNew })

onMounted(() => {
  const first = exportTypes.value.find((type) => type.allowed)
  if (first) {
    form.type = first.value
    void loadSchema()
  }
  void loadHistory()
})

onBeforeUnmount(stopPolling)
</script>
