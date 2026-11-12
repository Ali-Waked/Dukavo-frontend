<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { Globe, HelpCircle, MoreHorizontal, Pencil, Plus, RefreshCw, Tags, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import {
  createHelpTag,
  deleteHelpTag,
  fetchHelpTags,
  updateHelpTag,
} from '@/services/platformHelpService'
import type { Paginated } from '@/types/api'
import type { HelpTagPayload, HelpTagRecord } from '@/types/help'

/**
 * Help Center tag administration.
 *
 * Tags are lightweight search hooks shared across articles: a small managed
 * vocabulary, not free text. Deleting a tag removes the link, never the
 * articles carrying it — the modal says so before the request.
 */

const PER_PAGE = 15

const { t } = useI18n()
const toast = useToast()

const rows = ref<HelpTagRecord[]>([])
const meta = ref<Paginated<HelpTagRecord>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const query = ref('')
const debouncedQuery = useDebounce(query, 300)

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('helpCenter.tagName') },
  { key: 'slug', label: t('common.slug') },
  { key: 'articles', label: t('helpCenter.articlesField'), width: '7rem' },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const hasFilters = computed(() => query.value.trim() !== '')

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchHelpTags({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

watch(debouncedQuery, () => {
  page.value = 1
  void load()
})

watch(page, () => void load())

onMounted(load)

/* -------------------------------------------------------------------- form */

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const formName = ref('')
const formNameAr = ref('')

const formError = ref<string | null>(null)
const nameError = ref<string | null>(null)
const saving = ref(false)

function openCreate(): void {
  editingId.value = null
  formName.value = ''
  formNameAr.value = ''
  formError.value = null
  nameError.value = null
  formOpen.value = true
}

function openEdit(tag: HelpTagRecord): void {
  editingId.value = tag.id
  formName.value = tag.name
  formNameAr.value = tag.name_ar ?? ''
  formError.value = null
  nameError.value = null
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
}

function validateForm(): boolean {
  nameError.value = null
  if (formName.value.trim() === '') {
    nameError.value = t('validation.required')
  }
  return nameError.value === null
}

function buildPayload(): HelpTagPayload {
  return {
    name: formName.value.trim(),
    name_ar: formNameAr.value.trim() || null,
  }
}

function showFormError(caught: unknown): void {
  if (caught instanceof ApiError && caught.fields) {
    nameError.value = caught.fields['name']?.[0] ?? null
    if (nameError.value === null) {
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
      await updateHelpTag(editingId.value, buildPayload())
      toast.success(t('helpCenter.tagUpdated'))
    } else {
      await createHelpTag(buildPayload())
      toast.success(t('helpCenter.tagCreated'))
    }
    closeForm()
    await load()
  } catch (caught) {
    showFormError(caught)
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------------ delete */

const pendingDelete = ref<HelpTagRecord | null>(null)
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const tag = pendingDelete.value
  if (!tag) return

  deleting.value = true
  try {
    await deleteHelpTag(tag.id)
    toast.success(t('helpCenter.tagDeleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

/* -------------------------------------------------------------- translation */

const translationTarget = ref<HelpTagRecord | null>(null)
const translationOpen = ref(false)

function openTranslations(tag: HelpTagRecord): void {
  translationTarget.value = tag
  translationOpen.value = true
}
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('helpCenter.tagsTitle')" :description="t('helpCenter.tagsSubtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('action.refresh') }}
        </BaseButton>
        <BaseButton :icon="Plus" @click="openCreate">
          {{ t('helpCenter.createTag') }}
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
        :placeholder="t('helpCenter.tagsSearchPlaceholder')"
      />
      <BaseButton v-if="hasFilters" variant="ghost" @click="query = ''">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="tag in rows" :key="tag.id">
          <td class="px-4 py-3">
            <span class="font-medium text-ink">{{ tag.name }}</span>
            <span v-if="tag.name_ar" class="mt-0.5 block text-small text-muted" dir="rtl">
              {{ tag.name_ar }}
            </span>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ tag.slug }}
          </td>

          <td class="px-4 py-3 text-muted tabular-nums">
            {{ tag.article_count }}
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
                    @click="close(); openEdit(tag)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openTranslations(tag)"
                  >
                    <Globe class="size-4 text-muted" />
                    {{ t('translation.open') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = tag"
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

          <BaseEmptyState v-else-if="rows.length === 0 && hasFilters" :title="t('common.noResults')">
            <template #action>
              <BaseButton variant="secondary" @click="query = ''">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="rows.length === 0"
            :icon="Tags"
            :title="t('helpCenter.tagsEmptyTitle')"
            :description="t('helpCenter.tagsEmptyBody')"
          >
            <template #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('helpCenter.createTag') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>

        <template #footer>
          <BasePagination v-if="meta" :meta="meta" :disabled="loading" @change="page = $event" />
        </template>
      </BaseTable>
    </div>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('helpCenter.createTag') : t('helpCenter.editTag')"
      size="sm"
      @close="closeForm"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <BaseInput
          v-model="formName"
          :label="t('helpCenter.tagName')"
          :error="nameError"
          :placeholder="t('helpCenter.tagNamePlaceholder')"
          maxlength="60"
          required
        />

        <BaseInput
          v-model="formNameAr"
          :label="t('helpCenter.tagNameAr')"
          :placeholder="t('helpCenter.tagNamePlaceholderAr')"
          :hint="t('common.optional')"
          maxlength="60"
          dir="rtl"
        />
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
      :title="t('helpCenter.deleteTagTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('helpCenter.deleteTagBody', { name: pendingDelete?.name ?? '' }) }}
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
      entity="help_tag"
      :record-id="translationTarget.id"
      :entity-name="translationTarget.name"
      surface="platform"
      @changed="load"
    />
  </div>
</template>
