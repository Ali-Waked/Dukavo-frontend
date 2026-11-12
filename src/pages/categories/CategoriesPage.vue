<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ContextualHelpLink from '@/components/help/ContextualHelpLink.vue'
import { FolderTree, Globe, MoreHorizontal, Pencil, Plus, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useSlugAvailability } from '@/composables/useSlugAvailability'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import LanguageTabs from '@/components/ui/LanguageTabs.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import {
  checkCategorySlug,
  createCategory,
  deleteCategory,
  fetchCategoryTree,
  updateCategory,
  type CategoryPayload,
} from '@/services/categoryService'
import type { Category } from '@/types/catalogue'
import type { Locale } from '@/types/enums'
import { pickLocalized } from '@/utils/localizedContent'
import { statusTone } from '@/utils/status'
import { formatNumber } from '@/utils/format'

/**
 * Category tree manager.
 *
 * The tree endpoint already returns the nested shape the page renders, so the
 * table flattens it once and indents children by depth — the hierarchy stays
 * visible without a bespoke tree control. Search runs on the client over both
 * language columns and keeps the ancestors of a matching child, so an Arabic
 * name still renders inside its English parent rather than as a stray row.
 */

const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const INDENT = ['ps-0', 'ps-4', 'ps-8', 'ps-12'] as const

interface FlatCategory {
  category: Category
  depth: number
}

function flatten(categories: Category[], depth = 0, out: FlatCategory[] = []): FlatCategory[] {
  for (const category of categories) {
    out.push({ category, depth })
    if (category.children && category.children.length > 0) {
      flatten(category.children, depth + 1, out)
    }
  }
  return out
}

function findById(categories: Category[], id: number): Category | null {
  for (const category of categories) {
    if (category.id === id) return category
    const found = category.children ? findById(category.children, id) : null
    if (found) return found
  }
  return null
}

function collectSubtree(category: Category | null, into: Set<number>): void {
  if (!category) return
  into.add(category.id)
  for (const child of category.children ?? []) {
    collectSubtree(child, into)
  }
}

/** The copy a merchant should see in the current interface language. */
function categoryName(category: Category): string {
  return pickLocalized(category.name, category.name_ar, locale.value)
}

function hasArabicName(category: Category): boolean {
  return (category.name_ar ?? '').trim() !== ''
}

function matchesSearch(category: Category, needle: string): boolean {
  return [category.name, category.name_ar, category.description, category.description_ar, category.slug].some(
    (value) => (value ?? '').toLowerCase().includes(needle),
  )
}

/**
 * Keep a matching category and every ancestor needed to render its path.
 *
 * Searching the Arabic name of a child must not detach it from its English
 * parent; the parent is included even when its own copy did not match.
 */
function filterTree(categories: Category[], needle: string): Category[] {
  const result: Category[] = []

  for (const category of categories) {
    const children = filterTree(category.children ?? [], needle)

    if (matchesSearch(category, needle) || children.length > 0) {
      result.push({ ...category, children })
    }
  }

  return result
}

const query = ref('')
const debouncedQuery = useDebounce(query, 300)

const tree = ref<Category[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const pendingDelete = ref<Category | null>(null)
const deleting = ref(false)

const translationTarget = ref<Category | null>(null)
const translationOpen = ref(false)

function openTranslations(category: Category): void {
  translationTarget.value = category
  translationOpen.value = true
}

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const activeLanguage = ref<Locale>('en')
const formName = ref('')
const formNameAr = ref('')
const formSlug = ref('')
const formDescription = ref('')
const formDescriptionAr = ref('')
const formParent = ref('')
const formActive = ref(true)
const nameError = ref<string | null>(null)
const nameArError = ref<string | null>(null)
const slugError = ref<string | null>(null)
const descriptionError = ref<string | null>(null)
const descriptionArError = ref<string | null>(null)
const formError = ref<string | null>(null)
const saving = ref(false)

const slugAvailability = useSlugAvailability(formSlug, checkCategorySlug, {
  ignore: editingId,
})

const slugHint = computed(() => {
  switch (slugAvailability.state.value) {
    case 'checking':
      return t('slug.checking')
    case 'available':
      return t('slug.available')
    case 'taken':
      return t('slug.taken')
    default:
      return t('slug.autoHint')
  }
})

const canManage = computed(() => auth.can('categories.manage'))

const hasSearch = computed(() => query.value.trim() !== '')

const flatRows = computed<FlatCategory[]>(() => flatten(tree.value))

const filteredRows = computed<FlatCategory[]>(() => {
  const needle = debouncedQuery.value.trim().toLowerCase()
  if (!needle) return flatRows.value

  return flatten(filterTree(tree.value, needle))
})

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('common.name') },
  { key: 'slug', label: t('categories.slug') },
  { key: 'products', label: t('categories.products'), align: 'end' },
  { key: 'status', label: t('common.status'), width: '9rem' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

/** Parent options skip the category being edited and everything beneath it. */
const parentOptions = computed(() => {
  const excluded = new Set<number>()
  if (editingId.value !== null) {
    collectSubtree(findById(tree.value, editingId.value), excluded)
  }

  const options = [{ value: '', label: t('categories.rootLevel') }]
  for (const { category, depth } of flatRows.value) {
    if (excluded.has(category.id)) continue
    options.push({
      value: String(category.id),
      label: `${'· '.repeat(depth)}${categoryName(category)}`,
    })
  }
  return options
})

function indentClass(depth: number): string {
  return INDENT[Math.min(depth, INDENT.length - 1)] ?? 'ps-0'
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    tree.value = await fetchCategoryTree({ includeInactive: true })
  } catch (caught) {
    error.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : caught instanceof ApiError
          ? caught.message
          : t('error.title')
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------- form */

function clearFormErrors(): void {
  nameError.value = null
  nameArError.value = null
  slugError.value = null
  descriptionError.value = null
  descriptionArError.value = null
  formError.value = null
}

function openCreate(): void {
  editingId.value = null
  activeLanguage.value = 'en'
  formName.value = ''
  formNameAr.value = ''
  formSlug.value = ''
  formDescription.value = ''
  formDescriptionAr.value = ''
  formParent.value = ''
  formActive.value = true
  clearFormErrors()
  formOpen.value = true
}

function openEdit(category: Category): void {
  editingId.value = category.id
  activeLanguage.value = 'en'
  formName.value = category.name
  formNameAr.value = category.name_ar ?? ''
  formSlug.value = category.slug
  formDescription.value = category.description ?? ''
  formDescriptionAr.value = category.description_ar ?? ''
  formParent.value = category.parent_id ? String(category.parent_id) : ''
  formActive.value = category.is_active
  clearFormErrors()
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
}

async function submitForm(): Promise<void> {
  clearFormErrors()

  if (!formName.value.trim()) {
    nameError.value = t('validation.required')
    return
  }

  // A slug already reported as taken would only come back as a 422; stop here so
  // the message lands on the field instead of the form banner.
  if (slugAvailability.state.value === 'taken') {
    slugError.value = t('slug.taken')
    return
  }

  saving.value = true
  const payload: CategoryPayload = {
    name: formName.value.trim(),
    name_ar: formNameAr.value.trim() || null,
    description: formDescription.value.trim() || null,
    description_ar: formDescriptionAr.value.trim() || null,
    parent_id: formParent.value ? Number(formParent.value) : null,
    is_active: formActive.value,
  }

  if (formSlug.value.trim()) {
    payload.slug = formSlug.value.trim()
  }

  try {
    if (editingId.value !== null) {
      await updateCategory(editingId.value, payload)
      toast.success(t('categories.updated'))
    } else {
      await createCategory(payload)
      toast.success(t('categories.created'))
    }
    closeForm()
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.fields) {
      nameError.value = caught.fields['name']?.[0] ?? null
      nameArError.value = caught.fields['name_ar']?.[0] ?? null
      slugError.value = caught.fields['slug']?.[0] ?? null
      descriptionError.value = caught.fields['description']?.[0] ?? null
      descriptionArError.value = caught.fields['description_ar']?.[0] ?? null

      if (
        !nameError.value &&
        !nameArError.value &&
        !slugError.value &&
        !descriptionError.value &&
        !descriptionArError.value
      ) {
        formError.value = caught.message || t('error.title')
      }
    } else {
      formError.value = caught instanceof ApiError && caught.message ? caught.message : t('error.title')
    }
  } finally {
    saving.value = false
  }
}

/* ----------------------------------------------------------------- delete */

async function confirmDelete(): Promise<void> {
  const category = pendingDelete.value
  if (!category) return

  deleting.value = true
  try {
    await deleteCategory(category.id)
    toast.success(t('categories.deleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    toast.error(
      caught instanceof ApiError && caught.message ? caught.message : t('error.title'),
    )
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('categories.title')" :description="t('categories.subtitle')">
      <template #actions>
        <ContextualHelpLink topic="translations" />
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('categories.add') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>

    <!-- Filters -->
    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('filter.searchPlaceholder')"
      />

      <BaseButton v-if="hasSearch" variant="ghost" @click="query = ''">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <!-- Tree -->
    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="filteredRows">
        <tr v-for="item in filteredRows" :key="item.category.id">
          <td class="px-4 py-3" :class="indentClass(item.depth)">
            <span class="flex items-center gap-2">
              <FolderTree v-if="item.depth === 0" class="size-4 shrink-0 text-muted" />
              <span class="font-medium text-ink">{{ categoryName(item.category) }}</span>
              <BaseBadge
                v-if="!hasArabicName(item.category)"
                size="sm"
                tone="warning"
                :title="t('content.missingArabicTitle')"
              >
                {{ t('content.missingArabic') }}
              </BaseBadge>
            </span>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ item.category.slug }}
          </td>

          <td
            class="px-4 py-3 text-end tabular-nums"
            :class="item.category.products_count ? 'text-ink' : 'text-subtle'"
          >
            {{
              item.category.products_count !== undefined
                ? formatNumber(item.category.products_count)
                : '—'
            }}
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(item.category.is_active ? 'active' : 'inactive')" dot>
              {{ item.category.is_active ? t('categories.active') : t('categories.inactive') }}
            </BaseBadge>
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
                  <button
                    v-if="auth.can('translations.generate')"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openTranslations(item.category)"
                  >
                    <Globe class="size-4 text-muted" />
                    {{ t('translation.open') }}
                  </button>

                  <button
                    v-if="canManage"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(item.category)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    v-if="canManage"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = item.category"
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
            v-if="filteredRows.length === 0 && hasSearch"
            :title="t('categories.emptySearchTitle')"
            :description="t('categories.emptySearchBody')"
          >
            <template #action>
              <BaseButton variant="secondary" @click="query = ''">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="filteredRows.length === 0"
            :icon="FolderTree"
            :title="t('categories.emptyTitle')"
            :description="t('categories.emptyBody')"
          >
            <template v-if="canManage" #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('categories.add') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>
      </BaseTable>
    </div>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('categories.create') : t('categories.edit')"
      @close="closeForm"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <div class="space-y-3">
          <LanguageTabs v-model="activeLanguage" />
          <p class="text-small text-muted">
            {{ activeLanguage === 'en' ? t('content.englishHint') : t('content.arabicHint') }}
          </p>
        </div>

        <template v-if="activeLanguage === 'en'">
          <BaseInput
            v-model="formName"
            :label="t('common.name')"
            :placeholder="t('categories.namePlaceholder')"
            :error="nameError"
            required
          />

          <BaseTextarea
            v-model="formDescription"
            :label="t('common.description')"
            :placeholder="t('categories.descriptionPlaceholder')"
            :error="descriptionError"
            :rows="3"
          />
        </template>

        <template v-else>
          <BaseInput
            v-model="formNameAr"
            dir="rtl"
            :label="t('content.fieldInLanguage', { field: t('common.name'), language: t('language.arabic') })"
            :placeholder="t('categories.namePlaceholderAr')"
            :error="nameArError"
          />

          <BaseTextarea
            v-model="formDescriptionAr"
            dir="rtl"
            :label="
              t('content.fieldInLanguage', {
                field: t('common.description'),
                language: t('language.arabic'),
              })
            "
            :placeholder="t('categories.descriptionPlaceholderAr')"
            :error="descriptionArError"
            :rows="3"
          />
        </template>

        <BaseInput
          v-model="formSlug"
          :label="t('categories.slug')"
          :placeholder="t('categories.slugPlaceholder')"
          :error="slugError"
          :hint="slugHint"
        />

        <BaseSelect
          v-model="formParent"
          :label="t('categories.parent')"
          :options="parentOptions"
        />

        <BaseSwitch v-model="formActive" :label="t('categories.active')" />
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="closeForm">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :loading="saving" @click="submitForm">
          {{ editingId === null ? t('action.create') : t('action.saveChanges') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Delete confirmation -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('categories.deleteTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('categories.deleteBody', { name: pendingDelete?.name ?? '' }) }}
      </p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="deleting" @click="pendingDelete = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">
          {{ t('action.delete') }}
        </BaseButton>
      </template>
    </BaseModal>

    <AITranslationAssistant
      v-if="translationTarget"
      v-model:open="translationOpen"
      entity="category"
      :record-id="translationTarget.id"
      :entity-name="translationTarget.name"
      @changed="load"
    />
  </div>
</template>
