<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Globe,
  HelpCircle,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { useSlugAvailability } from '@/composables/useSlugAvailability'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import {
  checkHelpCategorySlug,
  createHelpCategory,
  deleteHelpCategory,
  fetchHelpCategories,
  reorderHelpCategories,
  updateHelpCategory,
} from '@/services/platformHelpService'
import type { HelpCategoryPayload, HelpCategoryRecord } from '@/types/help'
import { HELP_CATEGORY_ICON_NAMES, helpCategoryIcon } from '@/utils/helpIcons'

/**
 * Help Center category administration.
 *
 * The whole list is loaded at once (it is a hand-curated handful, not a
 * growing stream) because ordering is global: the reader surfaces follow
 * `sort_order`, and a move here persists the full order in one request. A
 * category holding articles is archived, never deleted — the confirmation
 * modal says so, and the server refuses the delete anyway (409).
 */

const { t } = useI18n()
const toast = useToast()

const categories = ref<HelpCategoryRecord[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const query = ref('')
const debouncedQuery = useDebounce(query, 150)

const visibleCategories = computed(() => {
  const needle = debouncedQuery.value.trim().toLowerCase()
  if (needle === '') return categories.value
  return categories.value.filter(
    (category) =>
      category.name.toLowerCase().includes(needle)
      || (category.name_ar ?? '').toLowerCase().includes(needle)
      || category.slug.toLowerCase().includes(needle),
  )
})

const columns = computed<TableColumn[]>(() => [
  { key: 'category', label: t('helpCenter.categoryName') },
  { key: 'slug', label: t('common.slug') },
  { key: 'articles', label: t('helpCenter.articlesField'), width: '7rem' },
  { key: 'order', label: t('helpCenter.orderField'), width: '6rem' },
  { key: 'state', label: t('common.status'), width: '8rem' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/**
 * Load every category, following the paginator until the list is exhausted
 * (capped so a runaway table cannot loop forever). The per-page cap matches
 * the index route's own ceiling.
 */
async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const collected: HelpCategoryRecord[] = []
    for (let page = 1; page <= 20; page += 1) {
      const result = await fetchHelpCategories({ page, per_page: 100 })
      collected.push(...result.data)
      if (result.meta.current_page >= result.meta.last_page) break
    }
    categories.value = collected
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(load)

/* ------------------------------------------------------------- reordering */

const moving = ref(false)

/**
 * Swap two neighbours in the loaded order and persist the whole sequence.
 * The server writes each row's position, so the list and the reader surfaces
 * stay in step after one round trip.
 */
async function move(index: number, delta: -1 | 1): Promise<void> {
  const target = index + delta
  const list = visibleCategories.value
  if (moving.value || target < 0 || target >= list.length) return

  const source = list[index]
  const neighbour = list[target]
  if (source === undefined || neighbour === undefined) return

  const ids = categories.value.map((category) => category.id)
  const movedFrom = ids.indexOf(source.id)
  const neighbourFrom = ids.indexOf(neighbour.id)
  if (movedFrom === -1 || neighbourFrom === -1) return

  const movedId = ids[movedFrom]
  const neighbourId = ids[neighbourFrom]
  if (movedId === undefined || neighbourId === undefined) return

  ids[movedFrom] = neighbourId
  ids[neighbourFrom] = movedId

  moving.value = true
  try {
    await reorderHelpCategories(ids)
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    moving.value = false
  }
}

/* -------------------------------------------------------------------- form */

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const formName = ref('')
const formNameAr = ref('')
const formSlug = ref('')
const formSlugEdited = ref(false)
const formDescription = ref('')
const formDescriptionAr = ref('')
const formIcon = ref('')
const formSortOrder = ref('0')
const formActive = ref(true)
const formFeatured = ref(false)

const formError = ref<string | null>(null)
const nameError = ref<string | null>(null)
const slugError = ref<string | null>(null)
const saving = ref(false)

const { state: slugState } = useSlugAvailability(formSlug, checkHelpCategorySlug, {
  ignore: editingId,
})

const iconOptions = computed(() => [
  { value: '', label: t('helpCenter.iconNone') },
  ...HELP_CATEGORY_ICON_NAMES.map((name) => ({ value: name, label: name })),
])

const slugHint = computed<string | null>(() => {
  switch (slugState.value) {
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

/**
 * Auto-fill the slug until the admin edits it directly, mirroring the product
 * and newsletter forms. An Arabic-only name yields no honest slug, so the
 * field stays empty for the author to fill.
 */
watch(formName, (value) => {
  if (formSlugEdited.value) return
  formSlug.value = /^[\x00-\x7F]*$/.test(value) ? slugify(value) : ''
})

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function onSlugInput(value: string): void {
  formSlugEdited.value = true
  formSlug.value = value
}

function openCreate(): void {
  editingId.value = null
  formName.value = ''
  formNameAr.value = ''
  formSlug.value = ''
  formSlugEdited.value = false
  formDescription.value = ''
  formDescriptionAr.value = ''
  formIcon.value = ''
  formSortOrder.value = String(nextSortOrder.value)
  formActive.value = true
  formFeatured.value = false
  clearFormErrors()
  formOpen.value = true
}

function openEdit(category: HelpCategoryRecord): void {
  editingId.value = category.id
  formName.value = category.name
  formNameAr.value = category.name_ar ?? ''
  formSlug.value = category.slug
  formSlugEdited.value = true
  formDescription.value = category.description ?? ''
  formDescriptionAr.value = category.description_ar ?? ''
  formIcon.value = category.icon ?? ''
  formSortOrder.value = String(category.sort_order)
  formActive.value = category.is_active
  formFeatured.value = category.is_featured
  clearFormErrors()
  formOpen.value = true
}

const nextSortOrder = computed(() =>
  categories.value.length === 0
    ? 0
    : Math.max(...categories.value.map((category) => category.sort_order)) + 1,
)

function closeForm(): void {
  formOpen.value = false
}

function clearFormErrors(): void {
  formError.value = null
  nameError.value = null
  slugError.value = null
}

function validateForm(): boolean {
  clearFormErrors()
  if (formName.value.trim() === '') {
    nameError.value = t('validation.required')
  }
  return nameError.value === null
}

function buildPayload(): HelpCategoryPayload {
  return {
    name: formName.value.trim(),
    name_ar: formNameAr.value.trim() || null,
    slug: formSlug.value.trim() || null,
    description: formDescription.value.trim() || null,
    description_ar: formDescriptionAr.value.trim() || null,
    icon: formIcon.value || null,
    sort_order: Number(formSortOrder.value) || 0,
    is_active: formActive.value,
    is_featured: formFeatured.value,
  }
}

function showFormError(caught: unknown): void {
  if (caught instanceof ApiError && caught.fields) {
    const fields = caught.fields
    nameError.value = fields['name']?.[0] ?? null
    slugError.value = fields['slug']?.[0] ?? null

    if (nameError.value === null && slugError.value === null) {
      formError.value = caught.message || t('error.title')
    }
    return
  }
  formError.value = errorMessage(caught)
}

async function submitForm(): Promise<void> {
  if (!validateForm()) return

  saving.value = true
  try {
    if (editingId.value !== null) {
      await updateHelpCategory(editingId.value, buildPayload())
      toast.success(t('helpCenter.categoryUpdated'))
    } else {
      await createHelpCategory(buildPayload())
      toast.success(t('helpCenter.categoryCreated'))
    }
    closeForm()
    await load()
  } catch (caught) {
    showFormError(caught)
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------- archive and delete */

const busyId = ref<number | null>(null)

async function toggleActive(category: HelpCategoryRecord): Promise<void> {
  busyId.value = category.id
  try {
    await updateHelpCategory(category.id, { is_active: !category.is_active })
    toast.success(category.is_active ? t('helpCenter.categoryArchived') : t('helpCenter.categoryRestored'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

const pendingDelete = ref<HelpCategoryRecord | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const category = pendingDelete.value
  if (!category) return

  deleting.value = true
  try {
    await deleteHelpCategory(category.id)
    toast.success(t('helpCenter.categoryDeleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    // The server refuses the delete while articles remain (409) — the
    // toast carries its message rather than a generic failure.
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

/* ------------------------------------------------------- translation */

const translationTarget = ref<HelpCategoryRecord | null>(null)
const translationOpen = ref(false)

function openTranslations(category: HelpCategoryRecord): void {
  translationTarget.value = category
  translationOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.categoriesTitle')" :description="t('helpCenter.categoriesSubtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
        <BaseButton :icon="Plus" @click="openCreate">
          {{ t('helpCenter.createCategory') }}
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
        :placeholder="t('helpCenter.categoriesSearchPlaceholder')"
      />
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="visibleCategories">
        <tr v-for="(category, index) in visibleCategories" :key="category.id">
          <td class="px-4 py-3">
            <div class="flex items-center gap-3">
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
                <component :is="helpCategoryIcon(category.icon)" class="size-4.5" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <span class="block font-medium text-ink">{{ category.name }}</span>
                <span v-if="category.name_ar" class="block text-small text-muted" dir="rtl">
                  {{ category.name_ar }}
                </span>
              </div>
            </div>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ category.slug }}
          </td>

          <td class="px-4 py-3 text-muted tabular-nums">
            {{ category.article_count }}
          </td>

          <td class="px-4 py-3">
            <div class="flex items-center gap-1">
              <BaseButton
                variant="ghost"
                size="sm"
                :icon="ArrowUp"
                :aria-label="t('helpCenter.moveUp', { name: category.name })"
                :disabled="moving || index === 0"
                @click="move(index, -1)"
              />
              <BaseButton
                variant="ghost"
                size="sm"
                :icon="ArrowDown"
                :aria-label="t('helpCenter.moveDown', { name: category.name })"
                :disabled="moving || index === visibleCategories.length - 1"
                @click="move(index, 1)"
              />
            </div>
          </td>

          <td class="px-4 py-3">
            <div class="flex flex-wrap gap-1.5">
              <BaseBadge :tone="category.is_active ? 'success' : 'neutral'" dot>
                {{ category.is_active ? t('content.live') : t('content.hidden') }}
              </BaseBadge>
              <BaseBadge v-if="category.is_featured" tone="brand">
                {{ t('helpCenter.featured') }}
              </BaseBadge>
            </div>
          </td>

          <td class="px-4 py-3">
            <div class="flex justify-end">
              <BaseDropdown align="end">
                <template #trigger>
                  <span class="btn-icon" role="button" :aria-label="t('action.moreActions')" :title="t('action.moreActions')">
                    <MoreHorizontal class="size-5" />
                  </span>
                </template>

                <template #default="{ close }">
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(category)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openTranslations(category)"
                  >
                    <Globe class="size-4 text-muted" />
                    {{ t('translation.open') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    :disabled="busyId === category.id"
                    @click="close(); toggleActive(category)"
                  >
                    <component :is="category.is_active ? Archive : ArchiveRestore" class="size-4 text-muted" />
                    {{ category.is_active ? t('helpCenter.archiveCategory') : t('helpCenter.restoreCategory') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = category"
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
            v-if="error && !loading"
            :title="t('state.loadFailed')"
            :description="t('state.loadFailedBody')"
          >
            <template #action>
              <BaseButton variant="secondary" :icon="RefreshCw" @click="load">
                {{ t('action.retry') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState v-else-if="visibleCategories.length === 0 && query.trim() !== ''" :title="t('common.noResults')">
            <template #action>
              <BaseButton variant="secondary" @click="query = ''">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="visibleCategories.length === 0"
            :icon="HelpCircle"
            :title="t('helpCenter.categoriesEmptyTitle')"
            :description="t('helpCenter.categoriesEmptyBody')"
          >
            <template #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('helpCenter.createCategory') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>
      </BaseTable>
    </div>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('helpCenter.createCategory') : t('helpCenter.editCategory')"
      size="lg"
      @close="closeForm"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <BaseInput
          v-model="formName"
          :label="t('helpCenter.categoryName')"
          :error="nameError"
          :placeholder="t('helpCenter.categoryNamePlaceholder')"
          maxlength="120"
          required
        />

        <BaseInput
          :model-value="formSlug"
          :label="t('common.slug')"
          :error="slugError"
          :hint="slugHint ?? undefined"
          :placeholder="t('helpCenter.slugPlaceholder')"
          @update:model-value="onSlugInput"
        />

        <BaseTextarea
          v-model="formDescription"
          :label="t('helpCenter.categoryDescription')"
          :placeholder="t('helpCenter.categoryDescriptionPlaceholder')"
          :hint="t('common.optional')"
          :rows="3"
          :maxlength="500"
        />

        <div class="space-y-4 border-t border-line pt-4">
          <h3 class="text-sm font-semibold text-ink">{{ t('helpCenter.arabicSection') }}</h3>
          <p class="text-small text-muted">{{ t('helpCenter.arabicHint') }}</p>

          <BaseInput
            v-model="formNameAr"
            :label="t('helpCenter.categoryNameAr')"
            :placeholder="t('helpCenter.categoryNamePlaceholderAr')"
            maxlength="120"
            dir="rtl"
          />

          <BaseTextarea
            v-model="formDescriptionAr"
            :label="t('helpCenter.categoryDescriptionAr')"
            :placeholder="t('helpCenter.categoryDescriptionPlaceholderAr')"
            :rows="3"
            :maxlength="500"
            dir="rtl"
          />
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="formIcon"
            :label="t('helpCenter.iconField')"
            :options="iconOptions"
          />

          <BaseInput
            v-model="formSortOrder"
            type="number"
            min="0"
            :label="t('helpCenter.orderField')"
          />
        </div>

        <div class="grid gap-3 sm:grid-cols-2">
          <BaseSwitch v-model="formActive" :label="t('helpCenter.categoryActive')" />
          <BaseSwitch v-model="formFeatured" :label="t('helpCenter.categoryFeatured')" />
        </div>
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
      :title="t('helpCenter.deleteCategoryTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('helpCenter.deleteCategoryBody', { name: pendingDelete?.name ?? '' }) }}
      </p>
      <p v-if="pendingDelete && pendingDelete.article_count > 0" class="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-small text-ink">
        {{ t('helpCenter.deleteCategoryHasArticles') }}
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
      entity="help_category"
      :record-id="translationTarget.id"
      :entity-name="translationTarget.name"
      surface="platform"
      @changed="load"
    />
  </div>
</template>
