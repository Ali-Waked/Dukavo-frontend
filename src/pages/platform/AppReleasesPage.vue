<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Smartphone,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { APP_RELEASE_STATUS, statusOptions } from '@/constants/statuses'
import { PERMISSIONS } from '@/constants/permissions'
import {
  archiveAppRelease,
  createAppRelease,
  fetchAppReleaseStatistics,
  fetchAppReleases,
  previewAppRelease,
  publishAppRelease,
  unpublishAppRelease,
  updateAppRelease,
} from '@/services/appDistributionService'
import type { Paginated } from '@/types/api'
import type { AppPlatform, AppReleaseStatus } from '@/types/enums'
import type {
  AppRelease,
  AppReleasePayload,
  AppReleaseStatistics,
  PublicAppRelease,
} from '@/types/appDistribution'
import { formatBytes, formatDate, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform administration of Dukavo's Android releases.
 *
 * The page manages one lifecycle with named actions rather than a status
 * dropdown: create a draft, publish it (which archives the previous build),
 * unpause downloads, or archive it for good. Nothing here deletes a release —
 * download history must stay explainable.
 *
 * Only a role holding `app_management.manage` may mutate; reading is enough for
 * the statistics and preview. The server enforces the same slugs.
 */

const PER_PAGE = 15

type PendingActionKind = 'publish' | 'unpublish' | 'archive'

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const rows = ref<AppRelease[]>([])
const meta = ref<Paginated<AppRelease>['meta'] | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const page = ref(1)

const statistics = ref<AppReleaseStatistics | null>(null)
const statisticsLoading = ref(true)
const statisticsError = ref<string | null>(null)

const query = ref('')
const debouncedQuery = useDebounce(query, 300)
const statusFilter = ref('')
const platformFilter = ref('')

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string | null>>({})

const formApplicationName = ref('')
const formApplicationNameAr = ref('')
const formPlatform = ref<AppPlatform>('android')
const formVersionName = ref('')
const formVersionCode = ref('')
const formReleaseTitle = ref('')
const formReleaseTitleAr = ref('')
const formDescription = ref('')
const formDescriptionAr = ref('')
const formReleaseNotes = ref('')
const formReleaseNotesAr = ref('')
const formApkUrl = ref('')
const formReleasePageUrl = ref('')
const formMinimumVersion = ref('')
const formFileSizeMb = ref('')
const formReleaseDate = ref('')
const formForceUpdate = ref(false)
const formPublicDownloads = ref(true)

const previewOpen = ref(false)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)
const preview = ref<PublicAppRelease | null>(null)

const pendingAction = ref<{ release: AppRelease; kind: PendingActionKind } | null>(null)
const actionBusy = ref(false)

const canManage = computed(() => auth.can(PERMISSIONS.appManagement.manage))

const hasFilters = computed(
  () => query.value.trim() !== '' || statusFilter.value !== '' || platformFilter.value !== '',
)

const columns = computed<TableColumn[]>(() => [
  { key: 'application', label: t('platform.appReleases.application') },
  { key: 'release', label: t('platform.appReleases.releaseTitle') },
  { key: 'status', label: t('common.status'), width: '8rem' },
  { key: 'downloads', label: t('platform.appReleases.downloads'), align: 'end' },
  { key: 'release_date', label: t('platform.appReleases.releaseDate') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '4rem' },
])

const statusChoices = computed(() => [
  { value: '', label: t('filter.anyStatus') },
  ...statusOptions(APP_RELEASE_STATUS).map(({ value, meta: statusMeta }) => ({
    value,
    label: t(statusMeta.key),
  })),
])

const platformChoices = computed(() => [
  { value: '', label: t('common.all') },
  { value: 'android', label: t('platform.appReleases.platformAndroid') },
  { value: 'ios', label: t('platform.appReleases.platformIos') },
])

const platformFormChoices = computed(() => [
  { value: 'android', label: t('platform.appReleases.platformAndroid') },
])

const statCards = computed(() => {
  const stats = statistics.value
  return [
    {
      key: 'releases',
      label: t('platform.appReleases.statsReleases'),
      hint: t('platform.appReleases.statsHintReleases'),
      value: formatNumber(stats?.releases_total ?? 0),
      icon: Smartphone,
    },
    {
      key: 'published',
      label: t('platform.appReleases.statsPublished'),
      hint: t('platform.appReleases.statsHintPublished'),
      value: formatNumber(stats?.published_count ?? 0),
      icon: CheckCircle2,
    },
    {
      key: 'downloads',
      label: t('platform.appReleases.statsDownloads'),
      hint: t('platform.appReleases.statsHintDownloads'),
      value: formatNumber(stats?.downloads_total ?? 0),
      icon: Download,
    },
    {
      key: 'last7',
      label: t('platform.appReleases.statsLast7'),
      hint: t('platform.appReleases.statsHintLast7'),
      value: formatNumber(stats?.downloads_last_7_days ?? 0),
      icon: Rocket,
    },
    {
      key: 'last30',
      label: t('platform.appReleases.statsLast30'),
      hint: t('platform.appReleases.statsHintLast30'),
      value: formatNumber(stats?.downloads_last_30_days ?? 0),
      icon: Archive,
    },
  ]
})

const maxDailyDownloads = computed(() =>
  Math.max(1, ...(statistics.value?.daily_downloads ?? []).map((entry) => entry.downloads)),
)

const actionCopy = computed(() => {
  const pending = pendingAction.value
  if (!pending) {
    return { title: '', body: '', label: '' }
  }

  const version = pending.release.version_name

  switch (pending.kind) {
    case 'publish':
      return {
        title: t('platform.appReleases.publishTitle'),
        body: t('platform.appReleases.publishBody', { version }),
        label: t('platform.appReleases.publish'),
      }
    case 'unpublish':
      return {
        title: t('platform.appReleases.unpublishTitle'),
        body: t('platform.appReleases.unpublishBody'),
        label: t('platform.appReleases.unpublish'),
      }
    default:
      return {
        title: t('platform.appReleases.archiveTitle'),
        body: t('platform.appReleases.archiveBody'),
        label: t('action.archive'),
      }
  }
})

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function statusTone(status: AppReleaseStatus) {
  return APP_RELEASE_STATUS[status].tone
}

function statusLabel(status: AppReleaseStatus): string {
  return t(APP_RELEASE_STATUS[status].key)
}

async function loadReleases(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchAppReleases({
      page: page.value,
      per_page: PER_PAGE,
      search: debouncedQuery.value || undefined,
      status: (statusFilter.value as AppReleaseStatus) || undefined,
      platform: (platformFilter.value as AppPlatform) || undefined,
    })
    rows.value = result.data
    meta.value = result.meta
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadStatistics(): Promise<void> {
  statisticsLoading.value = true
  statisticsError.value = null
  try {
    statistics.value = await fetchAppReleaseStatistics()
  } catch (caught) {
    statisticsError.value = errorMessage(caught)
  } finally {
    statisticsLoading.value = false
  }
}

async function loadAll(): Promise<void> {
  await Promise.all([loadReleases(), loadStatistics()])
}

watch(debouncedQuery, () => {
  page.value = 1
  void loadReleases()
})

watch(statusFilter, () => {
  page.value = 1
  void loadReleases()
})

watch(platformFilter, () => {
  page.value = 1
  void loadReleases()
})

watch(page, () => void loadReleases())

function clearFilters(): void {
  query.value = ''
  statusFilter.value = ''
  platformFilter.value = ''
}

/* ------------------------------------------------------------------- form */

function fieldError(key: string): string | null {
  return fieldErrors.value[key] ?? null
}

function setFieldError(key: string, message: string | null): void {
  fieldErrors.value = { ...fieldErrors.value, [key]: message }
}

function clearFormErrors(): void {
  fieldErrors.value = {}
  formError.value = null
}

function resetForm(): void {
  editingId.value = null
  formApplicationName.value = ''
  formApplicationNameAr.value = ''
  formPlatform.value = 'android'
  formVersionName.value = ''
  formVersionCode.value = ''
  formReleaseTitle.value = ''
  formReleaseTitleAr.value = ''
  formDescription.value = ''
  formDescriptionAr.value = ''
  formReleaseNotes.value = ''
  formReleaseNotesAr.value = ''
  formApkUrl.value = ''
  formReleasePageUrl.value = ''
  formMinimumVersion.value = ''
  formFileSizeMb.value = ''
  formReleaseDate.value = ''
  formForceUpdate.value = false
  formPublicDownloads.value = true
  clearFormErrors()
}

function openCreate(): void {
  resetForm()
  formOpen.value = true
}

function bytesToMegabytes(bytes: number | null): string {
  if (!bytes) {
    return ''
  }

  return String(Math.round((bytes / (1024 * 1024)) * 100) / 100)
}

function openEdit(release: AppRelease): void {
  resetForm()
  editingId.value = release.id
  formApplicationName.value = release.application_name
  formApplicationNameAr.value = release.application_name_ar ?? ''
  formPlatform.value = release.platform
  formVersionName.value = release.version_name
  formVersionCode.value = release.version_code === null ? '' : String(release.version_code)
  formReleaseTitle.value = release.release_title
  formReleaseTitleAr.value = release.release_title_ar ?? ''
  formDescription.value = release.description ?? ''
  formDescriptionAr.value = release.description_ar ?? ''
  formReleaseNotes.value = release.release_notes ?? ''
  formReleaseNotesAr.value = release.release_notes_ar ?? ''
  formApkUrl.value = release.apk_url ?? ''
  formReleasePageUrl.value = release.release_page_url ?? ''
  formMinimumVersion.value = release.minimum_supported_version ?? ''
  formFileSizeMb.value = bytesToMegabytes(release.file_size_bytes)
  formReleaseDate.value = release.release_date ?? ''
  formForceUpdate.value = release.force_update
  formPublicDownloads.value = release.public_downloads_enabled
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
}

const VERSION_PATTERN = /^\d+(\.\d+){0,3}([+-][0-9A-Za-z.-]+)?$/
const APK_URL_PATTERN = /^https:\/\/\S+\.apk(?:\?\S*)?$/i
const HTTPS_URL_PATTERN = /^https:\/\/\S+$/i

function validateForm(): boolean {
  clearFormErrors()
  let valid = true

  const fail = (key: string, message: string): void => {
    setFieldError(key, message)
    valid = false
  }

  if (!formApplicationName.value.trim()) {
    fail('application_name', t('validation.required'))
  }

  if (!formVersionName.value.trim()) {
    fail('version_name', t('validation.required'))
  } else if (!VERSION_PATTERN.test(formVersionName.value.trim())) {
    fail('version_name', t('platform.appReleases.versionNameHint'))
  }

  const versionCode = Number(formVersionCode.value)
  if (!formVersionCode.value.trim()) {
    fail('version_code', t('validation.required'))
  } else if (!Number.isInteger(versionCode) || versionCode < 1) {
    fail('version_code', t('validation.positive'))
  }

  if (!formReleaseTitle.value.trim()) {
    fail('release_title', t('validation.required'))
  }

  if (!formApkUrl.value.trim()) {
    fail('apk_url', t('validation.required'))
  } else if (!APK_URL_PATTERN.test(formApkUrl.value.trim())) {
    fail('apk_url', t('platform.appReleases.validationApkUrl'))
  }

  if (formReleasePageUrl.value.trim() && !HTTPS_URL_PATTERN.test(formReleasePageUrl.value.trim())) {
    fail('release_page_url', t('validation.httpsUrl'))
  }

  if (formMinimumVersion.value.trim() && !VERSION_PATTERN.test(formMinimumVersion.value.trim())) {
    fail('minimum_supported_version', t('platform.appReleases.versionNameHint'))
  }

  if (formFileSizeMb.value.trim()) {
    const megabytes = Number(formFileSizeMb.value)
    if (!Number.isFinite(megabytes) || megabytes <= 0) {
      fail('file_size_bytes', t('validation.positive'))
    }
  }

  return valid
}

function buildPayload(): AppReleasePayload {
  const megabytes = Number(formFileSizeMb.value)

  return {
    application_name: formApplicationName.value.trim(),
    application_name_ar: formApplicationNameAr.value.trim() || null,
    platform: formPlatform.value,
    version_name: formVersionName.value.trim(),
    version_code: Number(formVersionCode.value),
    release_title: formReleaseTitle.value.trim(),
    release_title_ar: formReleaseTitleAr.value.trim() || null,
    description: formDescription.value.trim() || null,
    description_ar: formDescriptionAr.value.trim() || null,
    release_notes: formReleaseNotes.value.trim() || null,
    release_notes_ar: formReleaseNotesAr.value.trim() || null,
    apk_url: formApkUrl.value.trim(),
    release_page_url: formReleasePageUrl.value.trim() || null,
    minimum_supported_version: formMinimumVersion.value.trim() || null,
    file_size_bytes:
      formFileSizeMb.value.trim() && Number.isFinite(megabytes) && megabytes > 0
        ? Math.round(megabytes * 1024 * 1024)
        : null,
    release_date: formReleaseDate.value || null,
    force_update: formForceUpdate.value,
    public_downloads_enabled: formPublicDownloads.value,
  }
}

function applyServerFieldErrors(caught: ApiError): boolean {
  if (!caught.fields) {
    return false
  }

  let any = false
  const mapped: Record<string, string | null> = {}

  for (const [key, messages] of Object.entries(caught.fields)) {
    mapped[key] = messages[0] ?? null
    any = true
  }

  fieldErrors.value = mapped
  return any
}

async function submitForm(): Promise<void> {
  if (!validateForm()) {
    return
  }

  saving.value = true
  try {
    if (editingId.value !== null) {
      await updateAppRelease(editingId.value, buildPayload())
      toast.success(t('platform.appReleases.updated'))
    } else {
      await createAppRelease(buildPayload())
      toast.success(t('platform.appReleases.created'))
    }
    closeForm()
    await loadAll()
  } catch (caught) {
    if (caught instanceof ApiError && applyServerFieldErrors(caught)) {
      return
    }
    formError.value = errorMessage(caught)
  } finally {
    saving.value = false
  }
}

/* --------------------------------------------------------------- preview */

async function openPreview(release: AppRelease): Promise<void> {
  preview.value = null
  previewError.value = null
  previewOpen.value = true
  previewLoading.value = true
  try {
    preview.value = await previewAppRelease(release.id)
  } catch (caught) {
    previewError.value = errorMessage(caught)
  } finally {
    previewLoading.value = false
  }
}

/* --------------------------------------------------------------- actions */

function requestAction(release: AppRelease, kind: PendingActionKind): void {
  pendingAction.value = { release, kind }
}

async function performAction(): Promise<void> {
  const pending = pendingAction.value
  if (!pending) {
    return
  }

  actionBusy.value = true
  try {
    if (pending.kind === 'publish') {
      await publishAppRelease(pending.release.id)
      toast.success(t('platform.appReleases.published'))
    } else if (pending.kind === 'unpublish') {
      await unpublishAppRelease(pending.release.id)
      toast.success(t('platform.appReleases.unpublished'))
    } else {
      await archiveAppRelease(pending.release.id)
      toast.success(t('platform.appReleases.archived'))
    }
    pendingAction.value = null
    await loadAll()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    actionBusy.value = false
  }
}

onMounted(loadAll)
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="t('platform.appReleases.title')"
      :description="t('platform.appReleases.subtitle')"
    >
      <template #actions>
        <BaseButton v-if="canManage" :icon="Plus" @click="openCreate">
          {{ t('platform.appReleases.create') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadReleases">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <BaseAlert v-if="statisticsError" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ statisticsError }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadStatistics">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <!-- Statistics -->
    <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      <div v-for="card in statCards" :key="card.key" class="surface p-4">
        <div class="flex items-start justify-between gap-2">
          <p class="text-small font-medium text-muted">{{ card.label }}</p>
          <component :is="card.icon" class="size-4 shrink-0 text-subtle" aria-hidden="true" />
        </div>
        <p class="mt-2 text-h2 font-semibold tabular-nums text-ink">
          <span v-if="statisticsLoading" class="inline-block h-6 w-14 animate-pulse rounded bg-inset" />
          <span v-else>{{ card.value }}</span>
        </p>
        <p class="mt-0.5 text-caption text-subtle">{{ card.hint }}</p>
      </div>
    </div>

    <!-- Current release and leaderboard -->
    <div class="grid gap-4 lg:grid-cols-3">
      <div class="surface p-5 lg:col-span-2">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="text-h3 font-semibold text-ink">{{ t('platform.appReleases.currentTitle') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('platform.appReleases.subtitle') }}</p>
          </div>
          <RouterLink
            to="/download"
            target="_blank"
            class="text-small font-medium text-brand-ink hover:underline"
          >
            {{ t('platform.appReleases.viewPublicPage') }}
          </RouterLink>
        </div>

        <div v-if="statisticsLoading" class="mt-5 flex items-center gap-2 text-muted" role="status">
          <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
          <span>{{ t('state.loading') }}</span>
        </div>

        <div
          v-else-if="statistics?.current_release"
          class="mt-5 flex flex-col gap-4 rounded-xl border border-line bg-surface-2 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div class="flex items-start gap-3">
            <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
              <Smartphone class="size-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="font-semibold text-ink">{{ statistics.current_release.release_title }}</p>
              <p class="mt-0.5 text-small text-muted">
                {{ t('platform.appReleases.currentVersion', { version: statistics.current_release.version_name }) }}
                · {{ statistics.current_release.application_name }}
              </p>
              <p class="mt-0.5 text-caption text-subtle">
                {{ formatDate(statistics.current_release.release_date) }}
                · {{ t('platform.appReleases.currentDownloads', { count: formatNumber(statistics.current_release.downloads_count) }) }}
              </p>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <BaseBadge tone="success" dot>{{ t('status.appRelease.published') }}</BaseBadge>
            <BaseBadge v-if="!statistics.current_release.public_downloads_enabled" tone="warning">
              {{ t('platform.appReleases.previewPaused') }}
            </BaseBadge>
          </div>
        </div>

        <p v-else class="mt-5 rounded-xl border border-dashed border-line bg-surface-2 p-4 text-small text-muted">
          {{ t('platform.appReleases.currentEmpty') }}
        </p>
      </div>

      <div class="surface p-5">
        <h2 class="text-h3 font-semibold text-ink">{{ t('platform.appReleases.topTitle') }}</h2>

        <ol v-if="statistics?.top_releases.length" class="mt-4 space-y-3">
          <li
            v-for="(entry, index) in statistics.top_releases"
            :key="entry.id"
            class="flex items-center justify-between gap-3"
          >
            <div class="flex min-w-0 items-center gap-3">
              <span class="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-caption font-semibold text-muted">
                {{ index + 1 }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-small font-medium text-ink">{{ entry.release_title }}</p>
                <p class="truncate text-caption text-subtle">
                  {{ t('platform.appReleases.currentVersion', { version: entry.version_name }) }}
                </p>
              </div>
            </div>
            <span class="shrink-0 text-small font-semibold tabular-nums text-ink">
              {{ formatNumber(entry.downloads_count) }}
            </span>
          </li>
        </ol>

        <p v-else class="mt-4 text-small text-muted">{{ t('platform.appReleases.topEmpty') }}</p>

        <div v-if="statistics?.daily_downloads.length" class="mt-5 border-t border-line pt-4">
          <p class="text-caption font-medium text-muted">{{ t('platform.appReleases.dailyTitle') }}</p>
          <div class="mt-2 flex h-20 items-end gap-1" role="img" :aria-label="t('platform.appReleases.dailyTitle')">
            <span
              v-for="entry in statistics.daily_downloads"
              :key="entry.date"
              class="flex-1 rounded-t-sm bg-brand-500/70"
              :style="{ height: `${Math.max(4, (entry.downloads / maxDailyDownloads) * 100)}%` }"
              :title="`${entry.date}: ${formatNumber(entry.downloads)}`"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="surface flex flex-wrap items-end gap-3 p-4">
      <BaseInput
        v-model="query"
        class="min-w-56 flex-1"
        type="search"
        :label="t('filter.search')"
        :placeholder="t('platform.appReleases.searchPlaceholder')"
      />
      <BaseSelect v-model="statusFilter" class="w-44" :label="t('common.status')" :options="statusChoices" />
      <BaseSelect
        v-model="platformFilter"
        class="w-44"
        :label="t('platform.appReleases.filterPlatform')"
        :options="platformChoices"
      />
      <BaseButton v-if="hasFilters" variant="ghost" @click="clearFilters">
        {{ t('action.clearAll') }}
      </BaseButton>
    </div>

    <div class="surface overflow-hidden">
      <BaseTable :columns="columns" :loading="loading" :rows="rows">
        <tr v-for="release in rows" :key="release.id">
          <td class="px-4 py-3">
            <span class="block font-medium text-ink">{{ release.application_name }}</span>
            <span class="mt-0.5 block font-mono text-caption text-subtle">
              {{ release.version_name }} ({{ release.version_code }})
            </span>
          </td>

          <td class="px-4 py-3">
            <span class="block max-w-72 truncate text-ink">{{ release.release_title }}</span>
            <span class="mt-0.5 block text-caption text-subtle">
              {{ formatBytes(release.file_size_bytes) }}
            </span>
          </td>

          <td class="px-4 py-3">
            <BaseBadge :tone="statusTone(release.status)" dot>{{ statusLabel(release.status) }}</BaseBadge>
          </td>

          <td class="px-4 py-3 text-end tabular-nums text-muted">
            {{ formatNumber(release.downloads_count) }}
          </td>

          <td class="px-4 py-3 text-muted">
            {{ formatDate(release.release_date) }}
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
                    @click="close(); openPreview(release)"
                  >
                    <Eye class="size-4 text-muted" />
                    {{ t('platform.appReleases.preview') }}
                  </button>

                  <button
                    v-if="canManage"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); openEdit(release)"
                  >
                    <Pencil class="size-4 text-muted" />
                    {{ t('action.edit') }}
                  </button>

                  <button
                    v-if="canManage && release.status !== 'published'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); requestAction(release, 'publish')"
                  >
                    <Rocket class="size-4 text-muted" />
                    {{ t('platform.appReleases.publish') }}
                  </button>

                  <button
                    v-if="canManage && release.status === 'published'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); requestAction(release, 'unpublish')"
                  >
                    <EyeOff class="size-4 text-muted" />
                    {{ t('platform.appReleases.unpublish') }}
                  </button>

                  <button
                    v-if="canManage && release.status !== 'archived'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2.5 px-3 py-2 text-sm text-danger-ink transition hover:bg-danger-soft"
                    @click="close(); requestAction(release, 'archive')"
                  >
                    <Archive class="size-4" />
                    {{ t('action.archive') }}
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
              <BaseButton variant="secondary" :icon="RefreshCw" @click="loadReleases">
                {{ t('action.retry') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState v-else-if="rows.length === 0 && hasFilters" :title="t('platform.appReleases.emptyFilteredTitle')">
            <template #action>
              <BaseButton variant="secondary" @click="clearFilters">
                {{ t('action.clearAll') }}
              </BaseButton>
            </template>
          </BaseEmptyState>

          <BaseEmptyState
            v-else-if="rows.length === 0"
            :icon="Smartphone"
            :title="t('platform.appReleases.emptyTitle')"
            :description="t('platform.appReleases.emptyBody')"
          >
            <template v-if="canManage" #action>
              <BaseButton :icon="Plus" @click="openCreate">
                {{ t('platform.appReleases.create') }}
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
      :title="editingId === null ? t('platform.appReleases.create') : t('platform.appReleases.edit')"
      size="xl"
      @close="closeForm"
    >
      <div class="space-y-6">
        <BaseAlert v-if="formError" tone="danger" dismissible @dismiss="formError = null">
          {{ formError }}
        </BaseAlert>

        <p class="rounded-lg border border-line bg-surface-2 px-3 py-2 text-small text-muted">
          {{ t('platform.appReleases.draftNote') }}
        </p>

        <!-- Application -->
        <section class="space-y-4">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.appReleases.formIdentity') }}</h3>
            <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appReleases.formIdentityHint') }}</p>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model="formApplicationName"
              :label="t('platform.appReleases.applicationName')"
              :error="fieldError('application_name')"
              maxlength="120"
              required
            />
            <BaseInput
              v-model="formApplicationNameAr"
              :label="t('platform.appReleases.applicationNameAr')"
              :hint="t('platform.appReleases.arabicHint')"
              :error="fieldError('application_name_ar')"
              maxlength="120"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-3">
            <BaseSelect
              v-model="formPlatform"
              :label="t('platform.appReleases.filterPlatform')"
              :options="platformFormChoices"
              :error="fieldError('platform')"
              disabled
            />
            <BaseInput
              v-model="formVersionName"
              :label="t('platform.appReleases.versionName')"
              :hint="t('platform.appReleases.versionNameHint')"
              :error="fieldError('version_name')"
              maxlength="40"
              required
            />
            <BaseInput
              v-model="formVersionCode"
              type="number"
              min="1"
              step="1"
              :label="t('platform.appReleases.versionCode')"
              :hint="t('platform.appReleases.versionCodeHint')"
              :error="fieldError('version_code')"
              required
            />
          </div>
        </section>

        <!-- Copy -->
        <section class="space-y-4 border-t border-line pt-5">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.appReleases.formCopy') }}</h3>
            <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appReleases.formCopyHint') }}</p>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseInput
              v-model="formReleaseTitle"
              :label="t('platform.appReleases.releaseTitle')"
              :error="fieldError('release_title')"
              maxlength="200"
              required
            />
            <BaseInput
              v-model="formReleaseTitleAr"
              :label="t('platform.appReleases.releaseTitleAr')"
              :error="fieldError('release_title_ar')"
              maxlength="200"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseTextarea
              v-model="formDescription"
              :label="t('platform.appReleases.description')"
              :error="fieldError('description')"
              :rows="3"
              :maxlength="5000"
            />
            <BaseTextarea
              v-model="formDescriptionAr"
              :label="t('platform.appReleases.descriptionAr')"
              :error="fieldError('description_ar')"
              :rows="3"
              :maxlength="5000"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseTextarea
              v-model="formReleaseNotes"
              :label="t('platform.appReleases.releaseNotes')"
              :hint="t('platform.appReleases.releaseNotesHint')"
              :error="fieldError('release_notes')"
              :rows="6"
              :maxlength="20000"
            />
            <BaseTextarea
              v-model="formReleaseNotesAr"
              :label="t('platform.appReleases.releaseNotesAr')"
              :error="fieldError('release_notes_ar')"
              :rows="6"
              :maxlength="20000"
            />
          </div>
        </section>

        <!-- Distribution -->
        <section class="space-y-4 border-t border-line pt-5">
          <div>
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.appReleases.formDistribution') }}</h3>
            <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appReleases.formDistributionHint') }}</p>
          </div>

          <BaseInput
            v-model="formApkUrl"
            type="url"
            :label="t('platform.appReleases.apkUrl')"
            :hint="t('platform.appReleases.apkUrlHint')"
            :error="fieldError('apk_url')"
            maxlength="2048"
            placeholder="https://github.com/…/app-release.apk"
            required
          />

          <BaseInput
            v-model="formReleasePageUrl"
            type="url"
            :label="t('platform.appReleases.releasePageUrl')"
            :hint="t('platform.appReleases.releasePageUrlHint')"
            :error="fieldError('release_page_url')"
            maxlength="2048"
            placeholder="https://github.com/…/releases/tag/v1.4.2"
          />

          <div class="grid gap-4 sm:grid-cols-3">
            <BaseInput
              v-model="formMinimumVersion"
              :label="t('platform.appReleases.minimumSupportedVersion')"
              :hint="t('platform.appReleases.minimumSupportedVersionHint')"
              :error="fieldError('minimum_supported_version')"
              maxlength="40"
            />
            <BaseInput
              v-model="formFileSizeMb"
              type="number"
              min="0"
              step="0.1"
              :label="t('platform.appReleases.fileSize')"
              :hint="t('platform.appReleases.fileSizeHint')"
              :error="fieldError('file_size_bytes')"
            />
            <BaseInput
              v-model="formReleaseDate"
              type="date"
              :label="t('platform.appReleases.releaseDate')"
              :error="fieldError('release_date')"
            />
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <BaseSwitch
              v-model="formForceUpdate"
              :label="t('platform.appReleases.forceUpdate')"
              :hint="t('platform.appReleases.forceUpdateHint')"
            />
            <BaseSwitch
              v-model="formPublicDownloads"
              :label="t('platform.appReleases.publicDownloads')"
              :hint="t('platform.appReleases.publicDownloadsHint')"
            />
          </div>
        </section>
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

    <!-- Preview -->
    <BaseModal
      :open="previewOpen"
      :title="t('platform.appReleases.previewTitle')"
      size="lg"
      @close="previewOpen = false"
    >
      <div v-if="previewLoading" class="flex items-center gap-2 py-8 text-muted" role="status">
        <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
        <span>{{ t('state.loading') }}</span>
      </div>

      <BaseAlert v-else-if="previewError" tone="danger" :title="t('error.title')">
        {{ previewError }}
      </BaseAlert>

      <div v-else-if="preview" class="space-y-5">
        <p class="text-small text-muted">{{ t('platform.appReleases.previewBody') }}</p>

        <div class="rounded-xl border border-line bg-surface-2 p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-caption font-medium uppercase tracking-wide text-subtle">
                {{ preview.application_name }}
              </p>
              <h3 class="mt-1 text-h3 font-semibold text-ink">{{ preview.release_title }}</h3>
              <p class="mt-1 text-small text-muted">
                {{ t('platform.appReleases.currentVersion', { version: preview.version_name }) }}
                · {{ preview.platform_label }}
                · {{ formatBytes(preview.file_size_bytes) }}
              </p>
            </div>

            <BaseBadge v-if="preview.download_url" tone="success" dot>
              {{ t('platform.appReleases.previewDownloadable') }}
            </BaseBadge>
            <BaseBadge v-else-if="preview.downloads_enabled" tone="neutral">
              {{ t('platform.appReleases.previewUnpublished') }}
            </BaseBadge>
            <BaseBadge v-else tone="warning" dot>
              {{ t('platform.appReleases.previewPaused') }}
            </BaseBadge>
          </div>

          <p v-if="preview.description" class="mt-3 text-small text-ink">{{ preview.description }}</p>

          <dl class="mt-4 grid gap-3 border-t border-line pt-3 text-small sm:grid-cols-2">
            <div>
              <dt class="text-subtle">{{ t('download.metaReleased') }}</dt>
              <dd class="mt-0.5 text-ink">{{ formatDate(preview.release_date) }}</dd>
            </div>
            <div>
              <dt class="text-subtle">{{ t('download.metaMinimum') }}</dt>
              <dd class="mt-0.5 text-ink">{{ preview.minimum_supported_version || '—' }}</dd>
            </div>
            <div>
              <dt class="text-subtle">{{ t('download.metaSize') }}</dt>
              <dd class="mt-0.5 text-ink">{{ formatBytes(preview.file_size_bytes) }}</dd>
            </div>
            <div>
              <dt class="text-subtle">{{ t('common.status') }}</dt>
              <dd class="mt-0.5 text-ink">
                <BaseBadge v-if="preview.force_update" tone="warning" size="sm">
                  {{ t('platform.appReleases.forceUpdate') }}
                </BaseBadge>
                <span v-else>—</span>
              </dd>
            </div>
          </dl>
        </div>

        <div>
          <h4 class="text-sm font-semibold text-ink">{{ t('download.notesTitle') }}</h4>
          <pre
            v-if="preview.release_notes"
            class="mt-2 whitespace-pre-wrap break-words rounded-lg border border-line bg-surface p-3 font-sans text-small text-ink"
          >{{ preview.release_notes }}</pre>
          <p v-else class="mt-2 text-small text-muted">
            {{ t('platform.appReleases.previewNotesEmpty') }}
          </p>
        </div>

        <p class="text-caption text-subtle">
          {{ formatDateTime(preview.published_at) }}
        </p>
      </div>

      <template #footer>
        <BaseButton variant="secondary" @click="previewOpen = false">
          {{ t('action.close') }}
        </BaseButton>
        <BaseButton to="/download" target="_blank">
          {{ t('platform.appReleases.previewOpenPage') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Publish / unpublish / archive confirmation -->
    <BaseModal
      :open="pendingAction !== null"
      :title="actionCopy.title"
      size="sm"
      @close="pendingAction = null"
    >
      <p class="text-sm text-muted">{{ actionCopy.body }}</p>

      <template #footer>
        <BaseButton variant="secondary" :disabled="actionBusy" @click="pendingAction = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton
          :variant="pendingAction?.kind === 'archive' ? 'danger' : 'primary'"
          :loading="actionBusy"
          @click="performAction"
        >
          {{ actionCopy.label }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
