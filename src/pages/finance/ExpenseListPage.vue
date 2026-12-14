<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Check, FileText, ListFilter, Pencil, Plus, RefreshCw, Trash2, X } from '@/components/icons'
import MerchantStoreSelector from '@/components/storefront/MerchantStoreSelector.vue'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  approveExpense,
  createExpense,
  createExpenseCategory,
  deleteExpense,
  deleteExpenseCategory,
  fetchExpenseCategories,
  fetchExpenses,
  rejectExpense,
  updateExpense,
  updateExpenseCategory,
} from '@/services/financeService'
import type {
  Expense,
  ExpenseCategory,
  ExpenseCategoryKind,
  ExpensePayload,
  ExpenseStatus,
} from '@/types/finance'
import type { Paginated } from '@/types/api'
import { formatCurrency, formatDate } from '@/utils/format'
import { statusTone } from '@/utils/status'

/**
 * Recorded merchant spend.
 *
 * Approval is a per-store policy: when it is on a saved row waits as `pending`
 * and only an explicit approval counts it. The screen never decides that on
 * its own — it shows the state the server returns.
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const {
  stores,
  selectedId,
  selectedStore,
  loading: storesLoading,
  load: loadStores,
} = useMerchantStore()

const canManage = computed(() => auth.can('expenses.manage'))

const PER_PAGE = 15

const query = ref('')
const status = ref('')
const categoryId = ref('')
const page = ref(1)

const debouncedQuery = useDebounce(query, 300)

const rows = ref<Expense[]>([])
const meta = ref<Paginated<Expense>['meta'] | null>(null)
const categories = ref<ExpenseCategory[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

const hasFilters = computed(() => query.value !== '' || status.value !== '' || categoryId.value !== '')

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'pending', label: t('status.expense.pending') },
  { value: 'approved', label: t('status.expense.approved') },
  { value: 'rejected', label: t('status.expense.rejected') },
])

const categoryOptions = computed(() => [
  { value: '', label: t('common.all') },
  ...categories.value.map((category) => ({ value: String(category.id), label: category.name })),
])

const editorCategoryOptions = computed(() => [
  { value: '', label: t('expenses.noCategory') },
  ...categories.value
    .filter((category) => category.is_active)
    .map((category) => ({ value: String(category.id), label: category.name })),
])

const kindOptions = computed(() => [
  { value: 'operating', label: t('finance.kind.operating') },
  { value: 'shipping', label: t('finance.kind.shipping') },
  { value: 'marketing', label: t('finance.kind.marketing') },
  { value: 'other', label: t('finance.kind.other') },
])

const columns = computed<TableColumn[]>(() => [
  { key: 'date', label: t('expenses.date') },
  { key: 'description', label: t('expenses.description') },
  { key: 'category', label: t('expenses.category') },
  { key: 'status', label: t('common.status'), width: '10rem' },
  { key: 'amount', label: t('expenses.amount'), align: 'end' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const editorOpen = ref(false)
const editorSaving = ref(false)
const editorError = ref<string | null>(null)
const editing = ref<Expense | null>(null)

const form = reactive({
  expense_category_id: '',
  amount: '',
  spent_at: formatDate(new Date()),
  description: '',
  reference: '',
  receipt_url: '',
  notes: '',
})

const categoriesOpen = ref(false)
const categorySaving = ref(false)
const categoryError = ref<string | null>(null)
const categoryEditing = ref<ExpenseCategory | null>(null)
const categoryForm = reactive({ name: '', kind: 'operating' as ExpenseCategoryKind })

let requestId = 0

function friendlyError(caught: unknown): string {
  if (caught instanceof ApiError && caught.isNetworkError) return t('auth.networkError')
  if (caught instanceof ApiError && caught.message) return caught.message
  return t('error.title')
}

function money(value: number): string {
  return formatCurrency(value, selectedStore.value?.currency ?? '')
}

async function load(): Promise<void> {
  if (!selectedId.value) return

  const id = ++requestId
  loading.value = true
  error.value = null

  try {
    const result = await fetchExpenses(selectedId.value, {
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      status: status.value ? (status.value as ExpenseStatus) : undefined,
      expense_category_id: categoryId.value ? Number(categoryId.value) : undefined,
    })

    if (id !== requestId) return
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    if (id !== requestId) return
    error.value = friendlyError(caught)
  } finally {
    if (id === requestId) loading.value = false
  }
}

async function loadCategories(): Promise<void> {
  if (!selectedId.value) return

  try {
    categories.value = await fetchExpenseCategories(selectedId.value)
  } catch (caught) {
    toast.error(friendlyError(caught))
  }
}

function resetFilters(): void {
  query.value = ''
  status.value = ''
  categoryId.value = ''
  page.value = 1
  void load()
}

function openCreate(): void {
  editing.value = null
  editorError.value = null
  form.expense_category_id = ''
  form.amount = ''
  form.spent_at = formatDate(new Date())
  form.description = ''
  form.reference = ''
  form.receipt_url = ''
  form.notes = ''
  editorOpen.value = true
}

function openEdit(expense: Expense): void {
  editing.value = expense
  editorError.value = null
  form.expense_category_id = expense.expense_category_id ? String(expense.expense_category_id) : ''
  form.amount = String(expense.amount)
  form.spent_at = expense.spent_at
  form.description = expense.description
  form.reference = expense.reference ?? ''
  form.receipt_url = expense.receipt_url ?? ''
  form.notes = expense.notes ?? ''
  editorOpen.value = true
}

async function saveExpense(): Promise<void> {
  if (!selectedId.value) return

  editorSaving.value = true
  editorError.value = null

  const payload: ExpensePayload = {
    expense_category_id: form.expense_category_id ? Number(form.expense_category_id) : null,
    amount: Number(form.amount),
    spent_at: form.spent_at,
    description: form.description.trim(),
    reference: form.reference.trim() || null,
    receipt_url: form.receipt_url.trim() || null,
    notes: form.notes.trim() || null,
  }

  try {
    if (editing.value) {
      await updateExpense(editing.value.id, payload)
      toast.success(t('expenses.updated'))
    } else {
      await createExpense(selectedId.value, payload)
      toast.success(t('expenses.created'))
    }

    editorOpen.value = false
    await load()
  } catch (caught) {
    editorError.value = friendlyError(caught)
  } finally {
    editorSaving.value = false
  }
}

async function decide(expense: Expense, approved: boolean): Promise<void> {
  try {
    if (approved) {
      await approveExpense(expense.id)
      toast.success(t('expenses.approved'))
    } else {
      await rejectExpense(expense.id)
      toast.success(t('expenses.rejected'))
    }

    await load()
  } catch (caught) {
    toast.error(friendlyError(caught))
  }
}

async function removeExpense(expense: Expense): Promise<void> {
  if (!window.confirm(t('expenses.deleteConfirm'))) return

  try {
    await deleteExpense(expense.id)
    toast.success(t('expenses.deleted'))
    await load()
  } catch (caught) {
    toast.error(friendlyError(caught))
  }
}

function openCategories(): void {
  categoryError.value = null
  categoryEditing.value = null
  categoryForm.name = ''
  categoryForm.kind = 'operating'
  categoriesOpen.value = true
}

function editCategory(category: ExpenseCategory): void {
  categoryEditing.value = category
  categoryForm.name = category.name
  categoryForm.kind = category.kind
}

async function saveCategory(): Promise<void> {
  if (!selectedId.value) return

  categorySaving.value = true
  categoryError.value = null

  try {
    if (categoryEditing.value) {
      await updateExpenseCategory(categoryEditing.value.id, {
        name: categoryForm.name.trim(),
        kind: categoryForm.kind,
      })
      toast.success(t('expenses.categoryUpdated'))
    } else {
      await createExpenseCategory(selectedId.value, {
        name: categoryForm.name.trim(),
        kind: categoryForm.kind,
      })
      toast.success(t('expenses.categoryCreated'))
    }

    categoryEditing.value = null
    categoryForm.name = ''
    categoryForm.kind = 'operating'
    await loadCategories()
  } catch (caught) {
    categoryError.value = friendlyError(caught)
  } finally {
    categorySaving.value = false
  }
}

async function removeCategory(category: ExpenseCategory): Promise<void> {
  if (!window.confirm(t('expenses.categoryDeleteConfirm'))) return

  try {
    await deleteExpenseCategory(category.id)
    toast.success(t('expenses.categoryDeleted'))
    await loadCategories()
  } catch (caught) {
    toast.error(friendlyError(caught))
  }
}

watch(debouncedQuery, () => {
  page.value = 1
  void load()
})

watch([status, categoryId], () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

watch(selectedId, () => {
  page.value = 1
  void loadCategories()
  void load()
})

onMounted(async () => {
  await loadStores()
  await loadCategories()
  await load()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('expenses.title')" :description="t('expenses.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" @click="openCategories">
          {{ t('expenses.categories') }}
        </BaseButton>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('expenses.add') }}
        </BaseButton>
      </template>
    </PageHeader>

    <MerchantStoreSelector
      v-model="selectedId"
      :stores="stores"
      :loading="storesLoading"
      :hint="t('expenses.storeHint')"
    />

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
        :placeholder="t('expenses.search')"
      />
      <BaseSelect v-model="status" class="w-44" :label="t('common.status')" :options="statusOptions" />
      <BaseSelect v-model="categoryId" class="w-52" :label="t('expenses.category')" :options="categoryOptions" />
      <BaseButton v-if="hasFilters" variant="ghost" @click="resetFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="expense in rows" :key="expense.id">
          <td class="whitespace-nowrap px-4 py-3 text-muted">{{ formatDate(expense.spent_at) }}</td>
          <td class="px-4 py-3">
            <span class="block font-medium text-ink">{{ expense.description }}</span>
            <span v-if="expense.reference" class="mt-0.5 block text-caption text-subtle" dir="ltr">
              {{ expense.reference }}
            </span>
          </td>
          <td class="px-4 py-3 text-muted">{{ expense.category?.name || t('expenses.noCategory') }}</td>
          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(expense.status)" dot>{{ expense.status_label }}</BaseBadge>
          </td>
          <td class="whitespace-nowrap px-4 py-3 text-end font-medium tabular-nums text-ink">
            {{ formatCurrency(expense.amount, expense.currency) }}
          </td>
          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseDropdown v-if="canManage" align="end">
                <template #trigger>
                  <span class="btn-icon" role="button" :aria-label="t('action.moreActions')">
                    <Pencil class="size-4" />
                  </span>
                </template>
                <template #default="{ close }">
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(expense)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>
                  <button
                    v-if="expense.status === 'pending'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); decide(expense, true)"
                  >
                    <Check class="size-4 text-muted" />
                    {{ t('expenses.approve') }}
                  </button>
                  <button
                    v-if="expense.status === 'pending'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); decide(expense, false)"
                  >
                    <X class="size-4 text-muted" />
                    {{ t('expenses.reject') }}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-start text-sm text-danger transition hover:bg-surface-2"
                    @click="close(); removeExpense(expense)"
                  >
                    <Trash2 class="size-4" />
                    {{ t('action.delete') }}
                  </button>
                </template>
              </BaseDropdown>
            </div>
          </td>
        </tr>

        <template #empty>
          <BaseEmptyState
            v-if="rows.length === 0 && hasFilters"
            :title="t('expenses.emptyFilterTitle')"
            :description="t('expenses.emptyFilterBody')"
            :icon="ListFilter"
          >
            <template #action>
              <BaseButton variant="secondary" @click="resetFilters">{{ t('action.clearAll') }}</BaseButton>
            </template>
          </BaseEmptyState>
          <BaseEmptyState
            v-else-if="rows.length === 0"
            :title="t('expenses.emptyTitle')"
            :description="t('expenses.emptyBody')"
            :icon="FileText"
          />
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <BaseModal :open="editorOpen" :title="editing ? t('expenses.edit') : t('expenses.add')" size="lg" @close="editorOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="editorError" tone="danger" :title="t('error.title')">{{ editorError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.amount" type="number" step="0.01" min="0.01" :label="t('expenses.amount')" required />
          <BaseInput v-model="form.spent_at" type="date" :label="t('expenses.date')" required />
        </div>

        <BaseInput v-model="form.description" :label="t('expenses.description')" required />
        <BaseSelect
          v-model="form.expense_category_id"
          :label="t('expenses.category')"
          :options="editorCategoryOptions"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput v-model="form.reference" :label="t('expenses.reference')" />
          <BaseInput v-model="form.receipt_url" :label="t('expenses.receiptUrl')" dir="ltr" />
        </div>

        <BaseTextarea v-model="form.notes" :label="t('expenses.notes')" :rows="3" />

        <div class="flex justify-end gap-2">
          <BaseButton variant="secondary" @click="editorOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton :loading="editorSaving" @click="saveExpense">{{ t('action.save') }}</BaseButton>
        </div>
      </div>
    </BaseModal>

    <BaseModal :open="categoriesOpen" :title="t('expenses.categories')" size="lg" @close="categoriesOpen = false">
      <div class="space-y-4">
        <BaseAlert v-if="categoryError" tone="danger" :title="t('error.title')">{{ categoryError }}</BaseAlert>

        <div v-if="canManage" class="grid gap-3 sm:grid-cols-[1fr_10rem_auto] sm:items-end">
          <BaseInput v-model="categoryForm.name" :label="t('expenses.categoryName')" />
          <BaseSelect v-model="categoryForm.kind" :label="t('expenses.categoryKind')" :options="kindOptions" />
          <BaseButton :loading="categorySaving" @click="saveCategory">
            {{ categoryEditing ? t('action.save') : t('action.add') }}
          </BaseButton>
        </div>

        <ul class="divide-y divide-line">
          <li v-for="category in categories" :key="category.id" class="flex items-center justify-between gap-3 py-2">
            <div class="min-w-0">
              <p class="truncate text-sm font-medium text-ink">{{ category.name }}</p>
              <p class="text-caption text-subtle">{{ category.kind_label }}</p>
            </div>
            <div v-if="canManage" class="flex items-center gap-1">
              <BaseButton size="sm" variant="ghost" :icon="Pencil" @click="editCategory(category)">
                {{ t('action.edit') }}
              </BaseButton>
              <BaseButton size="sm" variant="ghost" :icon="Trash2" @click="removeCategory(category)">
                {{ t('action.delete') }}
              </BaseButton>
            </div>
          </li>
          <li v-if="categories.length === 0" class="py-3 text-sm text-muted">{{ t('expenses.noCategories') }}</li>
        </ul>
      </div>
    </BaseModal>
  </div>
</template>
