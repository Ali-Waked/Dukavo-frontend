<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Check, MoreHorizontal, Pencil, Plus, RefreshCw, Store, Trash2 } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import CurrencySelect from '@/components/ui/CurrencySelect.vue'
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
import StoreCurrencyPanel from '@/components/stores/StoreCurrencyPanel.vue'
import {
  createStore,
  deleteStore,
  fetchStores,
  makeDefaultStore,
  updateStore,
  type StorePayload,
} from '@/services/storeService'
import { TRANSLATION_LANGUAGES } from '@/constants/translationLanguages'
import { ARAB_COUNTRIES } from '@/constants/arabCountries'
import type { Store as StoreRecord } from '@/types/catalogue'
import type { Locale, StoreStatus } from '@/types/enums'
import { statusTone } from '@/utils/status'
import { formatDateTime } from '@/utils/format'
import { pickLocalized } from '@/utils/localizedContent'

/**
 * Sales channels.
 *
 * The one list screen without pagination: `fetchStores` returns every store as
 * a plain array, so the status filter runs against rows already in memory and
 * never refetches. "Make default" does reload — the default is a tenant-level
 * fact that belongs to the whole list, not to one row, so a partial update
 * would leave the other badges wrong until the next visit.
 */

const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const rows = ref<StoreRecord[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const status = ref<string>('')

const pendingDelete = ref<StoreRecord | null>(null)
const deleting = ref(false)

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const activeLanguage = ref<Locale>('en')
const formName = ref('')
const formNameAr = ref('')
const formSlug = ref('')
const formDescription = ref('')
const formDescriptionAr = ref('')
const formStatus = ref<string>('active')
const formEmail = ref('')
const formPhone = ref('')
const formCountry = ref('')
const formCurrency = ref('')
const formTimezone = ref('')
const formLocales = ref<string[]>(['en', 'ar'])
const formIsDefault = ref(false)
const fieldErrors = ref<Record<string, string>>({})
const saving = ref(false)

const canManage = computed(() => auth.can('stores.manage'))

const defaultStore = computed(() => rows.value.find((store) => store.is_default) ?? null)

/** The copy a merchant should see in the current interface language. */
function storeName(store: StoreRecord): string {
  return pickLocalized(store.name, store.name_ar, locale.value)
}

function hasArabicName(store: StoreRecord): boolean {
  return (store.name_ar ?? '').trim() !== ''
}

const hasFilters = computed(() => status.value !== '')

const statusOptions = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  { value: 'active', label: t('status.store.active') },
  { value: 'inactive', label: t('status.store.inactive') },
])

const countryOptions = computed(() =>
  ARAB_COUNTRIES.map((country) => ({
    value: country.code,
    label: `${locale.value === 'ar' ? country.nameAr : country.name} (${country.code})`,
  })),
)

const statusFormOptions = computed(() => [
  { value: 'active', label: t('status.store.active') },
  { value: 'inactive', label: t('status.store.inactive') },
])

const filteredRows = computed(() =>
  status.value ? rows.value.filter((store) => store.status === status.value) : rows.value,
)

const columns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('common.name') },
  { key: 'slug', label: t('stores.slug') },
  { key: 'status', label: t('stores.status'), width: '9rem' },
  { key: 'default', label: t('stores.default'), width: '8rem' },
  { key: 'created', label: t('common.createdAt') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const STATUS_LABEL_KEYS = {
  active: 'status.store.active',
  inactive: 'status.store.inactive',
} as const

function statusLabel(value: StoreStatus): string {
  return t(STATUS_LABEL_KEYS[value])
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    rows.value = await fetchStores()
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

/** Client-side only: the fetch has no status parameter to narrow with. */
function clearFilters(): void {
  status.value = ''
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

/* ------------------------------------------------------------------- form */

/** Inputs this form tracks; anything else the server rejects falls to a toast. */
const BOUND_FIELDS = [
  'name',
  'name_ar',
  'slug',
  'description',
  'description_ar',
  'email',
  'phone',
  'country',
  'currency',
  'timezone',
  'enabled_locales',
] as const

function fieldError(field: string): string | null {
  return fieldErrors.value[field] ?? null
}

function clearFormErrors(): void {
  fieldErrors.value = {}
}

function openCreate(): void {
  editingId.value = null
  activeLanguage.value = 'en'
  formName.value = ''
  formNameAr.value = ''
  formSlug.value = ''
  formDescription.value = ''
  formDescriptionAr.value = ''
  formStatus.value = 'active'
  formEmail.value = ''
  formPhone.value = ''
  formCountry.value = ''
  formCurrency.value = auth.activeTenant?.currency ?? ''
  formTimezone.value = auth.activeTenant?.timezone ?? ''
  formLocales.value = ['en', 'ar']
  formIsDefault.value = false
  clearFormErrors()
  formOpen.value = true
}

function openEdit(store: StoreRecord): void {
  editingId.value = store.id
  activeLanguage.value = 'en'
  formName.value = store.name
  formNameAr.value = store.name_ar ?? ''
  formSlug.value = store.slug
  formDescription.value = store.description ?? ''
  formDescriptionAr.value = store.description_ar ?? ''
  formStatus.value = store.status
  formEmail.value = store.email ?? ''
  formPhone.value = store.phone ?? ''
  formCountry.value = store.country ?? ''
  formCurrency.value = store.currency
  formTimezone.value = store.timezone
  formLocales.value = store.enabled_locales && store.enabled_locales.length > 0 ? [...store.enabled_locales] : ['en', 'ar']
  formIsDefault.value = store.is_default
  clearFormErrors()
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
}

function toggleLocale(code: string, enabled: boolean): void {
  const next = new Set(formLocales.value)
  if (enabled) next.add(code)
  else next.delete(code)
  formLocales.value = [...next]
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validateForm(): boolean {
  const next: Record<string, string> = {}

  if (!formName.value.trim()) {
    next['name'] = t('validation.required')
  }

  const email = formEmail.value.trim()
  if (email && !EMAIL_PATTERN.test(email)) {
    next['email'] = t('validation.email')
  }

  if (formLocales.value.length === 0) {
    next['enabled_locales'] = t('stores.languagesRequired')
  }

  fieldErrors.value = next
  return Object.keys(next).length === 0
}

function showFormError(caught: unknown): void {
  if (caught instanceof ApiError && caught.fields) {
    const next: Record<string, string> = {}
    for (const field of BOUND_FIELDS) {
      const message = caught.fields[field]?.[0]
      if (message) next[field] = message
    }
    fieldErrors.value = next
    if (Object.keys(next).length > 0) return
  }

  toast.error(errorMessage(caught))
}

async function submitForm(): Promise<void> {
  if (!validateForm()) return

  saving.value = true
  const payload: StorePayload = {
    name: formName.value.trim(),
    name_ar: formNameAr.value.trim() || null,
    slug: formSlug.value.trim() || undefined,
    description: formDescription.value.trim() || null,
    description_ar: formDescriptionAr.value.trim() || null,
    status: formStatus.value as StoreStatus,
    email: formEmail.value.trim() || null,
    phone: formPhone.value.trim() || null,
    country: formCountry.value.trim().toUpperCase() || null,
    // Currency is set at creation. An existing store changes it only through
    // the dedicated conversion endpoint, so the edit form never sends it.
    currency: editingId.value === null ? formCurrency.value.trim() || undefined : undefined,
    timezone: formTimezone.value.trim() || undefined,
    enabled_locales: formLocales.value,
    is_default: formIsDefault.value,
  }

  try {
    if (editingId.value !== null) {
      await updateStore(editingId.value, payload)
      toast.success(t('stores.updated'))
    } else {
      await createStore(payload)
      toast.success(t('stores.created'))
    }
    closeForm()
    await load()
  } catch (caught) {
    showFormError(caught)
  } finally {
    saving.value = false
  }
}

/* ------------------------------------------------------------ mutations */

async function makeDefault(store: StoreRecord): Promise<void> {
  try {
    await makeDefaultStore(store.id)
    toast.success(t('stores.defaultSet'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  }
}

/**
 * After a conversion the row, the panel's history and the session's currency
 * all changed. Reloading the session is what makes every other screen start
 * formatting with the new code.
 */
async function onCurrencyConverted(): Promise<void> {
  await load()
  await auth.refreshSession()
}

async function confirmDelete(): Promise<void> {
  const store = pendingDelete.value
  if (!store) return

  deleting.value = true
  try {
    await deleteStore(store.id)
    toast.success(t('stores.deleted'))
    pendingDelete.value = null
    await load()
  } catch (caught) {
    // 409 covers "this is the default store" — the server's sentence explains
    // the refusal far better than a generic failure would.
    toast.error(errorMessage(caught))
  } finally {
    deleting.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('stores.title')" :description="t('stores.subtitle')">
      <template #actions>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('stores.add') }}
        </BaseButton>
      </template>
    </PageHeader>

    <!-- A failed refresh keeps the rows on screen; a failed first load is
         explained by the table's empty slot below. -->
    <BaseAlert v-if="error" tone="danger" dismissible @dismiss="error = null">
      {{ error }}
    </BaseAlert>

    <!-- The default store anchors the workspace currency, so its conversion
         lives here rather than inside the generic edit form. -->
    <StoreCurrencyPanel
      v-if="defaultStore"
      :store="defaultStore"
      @converted="onCurrencyConverted"
    />

    <!-- Filters -->
    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseSelect
        v-model="status"
        class="w-44"
        :label="t('stores.status')"
        :options="statusOptions"
      />

      <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <!-- Table -->
    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="filteredRows">
        <tr v-for="store in filteredRows" :key="store.id">
          <td class="px-4 py-3">
            <span class="flex items-center gap-2">
              <span class="font-medium text-ink">{{ storeName(store) }}</span>
              <BaseBadge
                v-if="!hasArabicName(store)"
                size="sm"
                tone="warning"
                :title="t('content.missingArabicTitle')"
              >
                {{ t('content.missingArabic') }}
              </BaseBadge>
            </span>
          </td>

          <td class="px-4 py-3 font-mono text-caption text-muted">
            {{ store.slug }}
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(store.status)" dot>
              {{ store.status_label ?? statusLabel(store.status) }}
            </BaseBadge>
          </td>

          <td class="px-4 py-3">
            <BaseBadge v-if="store.is_default" size="sm" tone="brand">
              {{ t('stores.isDefault') }}
            </BaseBadge>
            <span v-else class="text-subtle">—</span>
          </td>

          <td class="px-4 py-3 text-muted">
            {{ formatDateTime(store.created_at) }}
          </td>

          <td class="px-4 py-3">
            <div v-if="canManage" class="flex justify-end">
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
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(store)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    v-if="!store.is_default"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); makeDefault(store)"
                  >
                    <Check class="size-4 text-muted" />
                    {{ t('stores.makeDefault') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); pendingDelete = store"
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
            v-if="error && rows.length === 0"
            :title="t('state.loadFailed')"
            :description="t('state.loadFailedBody')"
          >
            <template #action>
              <BaseButton variant="secondary" :icon="RefreshCw" @click="load">
                {{ t('action.retry') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="filteredRows.length === 0 && hasFilters"
            :title="t('common.noResults')"
          >
            <template #action>
              <BaseButton variant="secondary" @click="clearFilters">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="filteredRows.length === 0"
            :icon="Store"
            :title="t('stores.emptyTitle')"
            :description="t('stores.emptyBody')"
          >
            <template v-if="canManage" #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('stores.add') }}
              </BaseButton>
            </template>
          </BaseEmptyState>
        </template>
      </BaseTable>
    </div>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('stores.create') : t('stores.edit')"
      size="lg"
      @close="closeForm"
    >
      <div class="space-y-4">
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
            :placeholder="t('stores.namePlaceholder')"
            :error="fieldError('name')"
            required
          />

          <BaseTextarea
            v-model="formDescription"
            :label="t('stores.description')"
            :placeholder="t('stores.descriptionPlaceholder')"
            :error="fieldError('description')"
            :rows="3"
          />
        </template>

        <template v-else>
          <BaseInput
            v-model="formNameAr"
            dir="rtl"
            :label="t('content.fieldInLanguage', { field: t('common.name'), language: t('language.arabic') })"
            :placeholder="t('stores.namePlaceholderAr')"
            :error="fieldError('name_ar')"
          />

          <BaseTextarea
            v-model="formDescriptionAr"
            dir="rtl"
            :label="
              t('content.fieldInLanguage', {
                field: t('stores.description'),
                language: t('language.arabic'),
              })
            "
            :placeholder="t('stores.descriptionPlaceholderAr')"
            :error="fieldError('description_ar')"
            :rows="3"
          />
        </template>

        <BaseInput
          v-model="formSlug"
          :label="t('stores.slug')"
          :error="fieldError('slug')"
          :hint="t('common.optional')"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="formEmail"
            type="email"
            :label="t('common.email')"
            :error="fieldError('email')"
            autocomplete="email"
          />

          <BaseInput
            v-model="formPhone"
            type="tel"
            :label="t('common.phone')"
            :error="fieldError('phone')"
            autocomplete="tel"
          />
        </div>

        <BaseSelect
          v-model="formCountry"
          :label="t('stores.country')"
          :hint="t('stores.countryHint')"
          :options="countryOptions"
          :error="fieldError('country')"
          :placeholder="t('stores.countryPlaceholder')"
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <CurrencySelect
            v-model="formCurrency"
            :label="t('common.currency')"
            :error="fieldError('currency')"
            :disabled="editingId !== null"
            :hint="editingId !== null ? t('currency.managedInPanel') : undefined"
          />

          <BaseInput
            v-model="formTimezone"
            :label="t('common.timezone')"
            :error="fieldError('timezone')"
          />
        </div>

        <BaseSelect
          v-model="formStatus"
          :label="t('stores.status')"
          :options="statusFormOptions"
        />

        <div class="space-y-3 rounded-lg border border-line bg-surface-2/50 p-4">
          <div>
            <p class="text-sm font-medium text-ink">{{ t('stores.languages') }}</p>
            <p class="mt-0.5 text-small text-muted">{{ t('stores.languagesHint') }}</p>
          </div>

          <div class="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            <BaseCheckbox
              v-for="language in TRANSLATION_LANGUAGES"
              :key="language.code"
              :model-value="formLocales.includes(language.code)"
              :label="language.label"
              :hint="language.code"
              @update:model-value="toggleLocale(language.code, $event)"
            />
          </div>

          <p v-if="fieldError('enabled_locales')" class="text-small text-danger-ink" role="alert">
            {{ fieldError('enabled_locales') }}
          </p>
        </div>

        <BaseSwitch v-model="formIsDefault" :label="t('stores.isDefault')" />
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
      :title="t('stores.deleteTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-sm text-muted">
        {{ t('stores.deleteBody', { name: pendingDelete ? storeName(pendingDelete) : '' }) }}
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
  </div>
</template>
