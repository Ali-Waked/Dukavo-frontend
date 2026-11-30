<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AndroidBrandIcon,
  AppleBrandIcon,
  Archive,
  BarChart3,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  History,
  Image as ImageIcon,
  Info,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Settings,
  Smartphone,
  Trash2,
  Upload,
  Workflow,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { PERMISSIONS } from '@/constants/permissions'
import { APP_RELEASE_STATUS } from '@/constants/statuses'
import {
  archiveAppRelease,
  fetchAppDownloads,
  fetchAppDownloadStatistics,
  fetchAppReleases,
  fetchMobileAppPageSettings,
  previewAppDownloads,
  publishAppDownload,
  publishAppRelease,
  unpublishAppDownload,
  unpublishAppRelease,
  updateAppDownload,
  updateMobileAppPageSettings,
  uploadAndroidApk,
} from '@/services/appDistributionService'
import type { Paginated } from '@/types/api'
import type { AppDistributionChannel, AppPlatform, AppReleaseStatus } from '@/types/enums'
import type {
  AppDownloadBundle,
  AppDownloadPayload,
  AppRelease,
  AppReleaseStatistics,
  MobileAppPageSettings,
  PublicAppDownload,
} from '@/types/appDistribution'
import { validateAndroidApkSource } from '@/utils/appReleaseApk'
import { formatBytes, formatDate, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform administration of Dukavo's public app download surface.
 *
 * This extends the per-platform download configuration with public page
 * settings, Android APK upload, release history/actions, and privacy-conscious
 * click analytics (downloads are tracked clicks, never installs). Each
 * platform's editable configuration is its current release (published build or
 * newest draft), so saving here writes the same records release history uses.
 *
 * Only a role holding `app_management.manage` may mutate; `app_management.view`
 * can read configuration, history and analytics. The server enforces the same
 * slugs. Public APIs expose only published/public-safe information.
 */

type MainTab = 'android' | 'ios' | 'page' | 'analytics'
type AndroidDestinationMode = 'direct' | 'google_play' | 'other'

const VERSION_PATTERN = /^\d+(\.\d+){0,3}([+-][0-9A-Za-z.-]+)?$/
const HTTPS_URL_PATTERN = /^https:\/\/\S+$/i
const RAW_IPA_PATTERN = /\.ipa(?:\?\S*)?$/i

interface PlatformForm {
  application_name: string
  application_name_ar: string
  version_name: string
  version_code: string
  release_title: string
  release_title_ar: string
  description: string
  description_ar: string
  release_notes: string
  release_notes_ar: string
  apk_url: string
  android_destination_mode: AndroidDestinationMode
  distribution_kind: string
  distribution_url: string
  ipa_url: string
  app_store_url: string
  testflight_url: string
  release_page_url: string
  github_repository_url: string
  github_workflow_url: string
  github_release_url: string
  build_info: string
  minimum_supported_version: string
  file_size_mb: string
  release_date: string
  force_update: boolean
  public_downloads_enabled: boolean
}

interface ScreenshotForm {
  url: string
  alt: string
  alt_ar: string
}

interface PageForm {
  page_visible: boolean
  app_name: string
  seo_title: string
  seo_title_ar: string
  seo_description: string
  seo_description_ar: string
}

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const mainTab = ref<MainTab>('android')
const platform = computed<AppPlatform>(() => (mainTab.value === 'ios' ? 'ios' : 'android'))

const bundle = ref<AppDownloadBundle | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const saving = ref(false)
const actionBusy = ref(false)
const fieldErrors = ref<Record<string, string | null>>({})

const history = reactive<Record<AppPlatform, AppRelease[]>>({ android: [], ios: [] })
const historyMeta = reactive<Record<AppPlatform, Paginated<AppRelease>['meta'] | null>>({ android: null, ios: null })
const historyLoading = reactive<Record<AppPlatform, boolean>>({ android: false, ios: false })
const historyError = reactive<Record<AppPlatform, string | null>>({ android: null, ios: null })

const pageSettings = ref<MobileAppPageSettings | null>(null)
const pageLoading = ref(false)
const pageSaving = ref(false)
const pageError = ref<string | null>(null)
const pageFieldErrors = ref<Record<string, string | null>>({})
const pageForm = reactive<PageForm>({
  page_visible: true,
  app_name: '',
  seo_title: '',
  seo_title_ar: '',
  seo_description: '',
  seo_description_ar: '',
})
const screenshots = ref<ScreenshotForm[]>([])
const iconFile = ref<File | null>(null)
const heroFile = ref<File | null>(null)
const socialFile = ref<File | null>(null)
const iconRemove = ref(false)
const heroRemove = ref(false)
const socialRemove = ref(false)

const stats = ref<AppReleaseStatistics | null>(null)
const statsLoading = ref(false)
const statsError = ref<string | null>(null)

const previewOpen = ref(false)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)
const preview = ref<{ android: PublicAppDownload | null; ios: PublicAppDownload | null } | null>(null)

const apkFile = ref<File | null>(null)
const apkUploading = ref(false)

const pendingReleaseAction = ref<{ release: AppRelease; kind: 'publish' | 'unpublish' | 'archive' } | null>(null)
const releaseActionBusy = ref(false)

const canManage = computed(() => auth.can(PERMISSIONS.appManagement.manage))

function emptyForm(target: AppPlatform): PlatformForm {
  return {
    application_name: 'Dukavo',
    application_name_ar: '',
    version_name: '',
    version_code: '',
    release_title: '',
    release_title_ar: '',
    description: '',
    description_ar: '',
    release_notes: '',
    release_notes_ar: '',
    apk_url: '',
    android_destination_mode: 'direct',
    distribution_kind: target === 'ios' ? 'app_store' : '',
    distribution_url: '',
    ipa_url: '',
    app_store_url: '',
    testflight_url: '',
    release_page_url: '',
    github_repository_url: '',
    github_workflow_url: '',
    github_release_url: '',
    build_info: '',
    minimum_supported_version: '',
    file_size_mb: '',
    release_date: '',
    force_update: false,
    public_downloads_enabled: true,
  }
}

const forms = reactive<Record<AppPlatform, PlatformForm>>({
  android: emptyForm('android'),
  ios: emptyForm('ios'),
})

const activeForm = computed(() => forms[platform.value])
const currentRelease = computed(() => (bundle.value ? bundle.value[platform.value] : null))

const mainTabs = computed<TabItem[]>(() => [
  { key: 'android', label: t('platform.appDownloads.tabAndroid') },
  { key: 'ios', label: t('platform.appDownloads.tabIos') },
  { key: 'page', label: t('platform.appDownloads.pageTab') },
  { key: 'analytics', label: t('platform.appDownloads.analyticsTab') },
])

const iosChannelChoices = computed(() => [
  { value: 'app_store', label: t('platform.appDownloads.channelAppStore') },
  { value: 'testflight', label: t('platform.appDownloads.channelTestFlight') },
  { value: 'other', label: t('platform.appDownloads.channelOther') },
])

const androidModeChoices = computed(() => [
  { value: 'direct', label: t('platform.appDownloads.androidDirect') },
  { value: 'google_play', label: t('platform.appDownloads.channelGooglePlay') },
  { value: 'other', label: t('platform.appDownloads.channelOther') },
])

const statusBadge = computed(() => {
  const release = currentRelease.value
  if (!release) {
    return { tone: 'neutral' as const, label: t('platform.appDownloads.statusNotConfigured'), dot: false }
  }
  if (release.status === 'published' && release.public_downloads_enabled) {
    return { tone: 'success' as const, label: t('platform.appDownloads.statusLive'), dot: true }
  }
  if (release.status === 'published') {
    return { tone: 'warning' as const, label: t('platform.appDownloads.statusPaused'), dot: true }
  }
  return { tone: 'neutral' as const, label: t('platform.appDownloads.statusDraft'), dot: false }
})

const isPublished = computed(() => currentRelease.value?.status === 'published')

const historyColumns = computed<TableColumn[]>(() => [
  { key: 'version', label: t('platform.appReleases.version') },
  { key: 'status', label: t('common.status'), width: '8rem' },
  { key: 'destination', label: t('platform.appDownloads.destinationColumn') },
  { key: 'downloads', label: t('platform.appReleases.downloads'), align: 'end', width: '7rem' },
  { key: 'updated', label: t('platform.appDownloads.updatedColumn') },
  { key: 'actions', label: t('common.actions'), align: 'end', width: '12rem' },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function fieldError(key: string): string | null {
  return fieldErrors.value[key] ?? null
}

function bytesToMegabytes(bytes: number | null): string {
  if (!bytes) return ''
  return String(Math.round((bytes / (1024 * 1024)) * 100) / 100)
}

function fillForm(target: AppPlatform): void {
  const release = bundle.value?.[target] ?? null
  const form = emptyForm(target)

  if (release) {
    form.application_name = release.application_name
    form.application_name_ar = release.application_name_ar ?? ''
    form.version_name = release.version_name
    form.version_code = release.version_code === null ? '' : String(release.version_code)
    form.release_title = release.release_title
    form.release_title_ar = release.release_title_ar ?? ''
    form.description = release.description ?? ''
    form.description_ar = release.description_ar ?? ''
    form.release_notes = release.release_notes ?? ''
    form.release_notes_ar = release.release_notes_ar ?? ''
    form.apk_url = release.apk_url ?? ''
    if (target === 'android') {
      const kind = release.distribution_kind
      if (kind === 'google_play' || kind === 'other') {
        form.android_destination_mode = kind
        form.distribution_kind = kind
      } else {
        form.android_destination_mode = 'direct'
        form.distribution_kind = ''
      }
    } else {
      form.distribution_kind = release.distribution_kind ?? 'app_store'
    }
    form.distribution_url = release.distribution_url ?? ''
    form.ipa_url = release.ipa_url ?? ''
    form.app_store_url = release.app_store_url ?? ''
    form.testflight_url = release.testflight_url ?? ''
    form.release_page_url = release.release_page_url ?? ''
    form.github_repository_url = release.github_repository_url ?? ''
    form.github_workflow_url = release.github_workflow_url ?? ''
    form.github_release_url = release.github_release_url ?? ''
    form.build_info = release.build_info ?? ''
    form.minimum_supported_version = release.minimum_supported_version ?? ''
    form.file_size_mb = bytesToMegabytes(release.file_size_bytes)
    form.release_date = release.release_date ?? ''
    form.force_update = release.force_update
    form.public_downloads_enabled = release.public_downloads_enabled
  }

  Object.assign(forms[target], form)
}

async function loadBundle(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    bundle.value = await fetchAppDownloads()
    fillForm('android')
    fillForm('ios')
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadHistory(target: AppPlatform): Promise<void> {
  historyLoading[target] = true
  historyError[target] = null
  try {
    const result = await fetchAppReleases({ platform: target, per_page: 50, page: 1 })
    history[target] = result.data
    historyMeta[target] = result.meta
  } catch (caught) {
    historyError[target] = errorMessage(caught)
  } finally {
    historyLoading[target] = false
  }
}

async function loadPageSettings(): Promise<void> {
  pageLoading.value = true
  pageError.value = null
  try {
    const settings = await fetchMobileAppPageSettings()
    pageSettings.value = settings
    pageForm.page_visible = settings.page_visible
    pageForm.app_name = settings.app_name ?? ''
    pageForm.seo_title = settings.seo_title ?? ''
    pageForm.seo_title_ar = settings.seo_title_ar ?? ''
    pageForm.seo_description = settings.seo_description ?? ''
    pageForm.seo_description_ar = settings.seo_description_ar ?? ''
    screenshots.value = (settings.featured_screenshots ?? [])
      .map((item) => ({
        url: String((item as Record<string, unknown>).url ?? (item as Record<string, unknown>).path ?? ''),
        alt: String((item as Record<string, unknown>).alt ?? ''),
        alt_ar: String((item as Record<string, unknown>).alt_ar ?? ''),
      }))
      .filter((item) => item.url.trim() !== '' || item.alt !== '' || item.alt_ar !== '')
    iconFile.value = null
    heroFile.value = null
    socialFile.value = null
    iconRemove.value = false
    heroRemove.value = false
    socialRemove.value = false
  } catch (caught) {
    pageError.value = errorMessage(caught)
  } finally {
    pageLoading.value = false
  }
}

async function loadStatistics(): Promise<void> {
  statsLoading.value = true
  statsError.value = null
  try {
    stats.value = await fetchAppDownloadStatistics()
  } catch (caught) {
    statsError.value = errorMessage(caught)
  } finally {
    statsLoading.value = false
  }
}

function clearErrors(): void {
  fieldErrors.value = {}
}

function validate(): boolean {
  clearErrors()
  const form = activeForm.value
  let valid = true

  const fail = (key: string, message: string): void => {
    fieldErrors.value = { ...fieldErrors.value, [key]: message }
    valid = false
  }

  if (!form.application_name.trim()) fail('application_name', t('validation.required'))
  if (!form.version_name.trim()) {
    fail('version_name', t('validation.required'))
  } else if (!VERSION_PATTERN.test(form.version_name.trim())) {
    fail('version_name', t('platform.appReleases.versionNameHint'))
  }
  if (!form.release_title.trim()) fail('release_title', t('validation.required'))

  if (platform.value === 'android') {
    if (form.android_destination_mode === 'direct') {
      const apkIssue = validateAndroidApkSource({
        apkUrl: form.apk_url,
        uploadedApkPath: currentRelease.value?.uploaded_apk_path,
        resolvedDownloadUrl: currentRelease.value?.resolved_download_url,
      })

      if (apkIssue === 'required') fail('apk_url', t('platform.appDownloads.validationApkRequired'))
      if (apkIssue === 'bundle') fail('apk_url', t('platform.appDownloads.validationApkBundle'))
      if (apkIssue === 'invalid_url') fail('apk_url', t('platform.appReleases.validationApkUrl'))
      if (apkIssue === 'storage') fail('apk_url', t('platform.appDownloads.validationApkStorage'))
    } else {
      if (!form.distribution_url.trim()) {
        fail('distribution_url', t('validation.required'))
      } else if (!HTTPS_URL_PATTERN.test(form.distribution_url.trim())) {
        fail('distribution_url', t('validation.httpsUrl'))
      } else if (form.android_destination_mode === 'google_play' && !/^https:\/\/play\.google\.com\//i.test(form.distribution_url.trim())) {
        fail('distribution_url', t('platform.appDownloads.validationGooglePlay'))
      }
    }
  } else {
    if (!form.distribution_url.trim()) {
      fail('distribution_url', t('validation.required'))
    } else if (RAW_IPA_PATTERN.test(form.distribution_url.trim())) {
      fail('distribution_url', t('platform.appDownloads.validationIpa'))
    } else if (!HTTPS_URL_PATTERN.test(form.distribution_url.trim())) {
      fail('distribution_url', t('validation.httpsUrl'))
    }
    if (form.distribution_kind === 'app_store' && form.distribution_url.trim() && !/^https:\/\/apps\.apple\.com\//i.test(form.distribution_url.trim())) {
      fail('distribution_url', t('platform.appDownloads.validationAppStore'))
    }
    if (form.distribution_kind === 'testflight' && form.distribution_url.trim() && !/^https:\/\/testflight\.apple\.com\//i.test(form.distribution_url.trim())) {
      fail('distribution_url', t('platform.appDownloads.validationTestFlight'))
    }
  }

  const optionalUrls: Array<[keyof PlatformForm, string]> = [
    ['release_page_url', 'release_page_url'],
    ['github_repository_url', 'github_repository_url'],
    ['github_workflow_url', 'github_workflow_url'],
    ['github_release_url', 'github_release_url'],
    ['ipa_url', 'ipa_url'],
    ['app_store_url', 'app_store_url'],
    ['testflight_url', 'testflight_url'],
  ]
  for (const [field, key] of optionalUrls) {
    const value = String(form[field] ?? '').trim()
    if (value && !HTTPS_URL_PATTERN.test(value)) {
      fail(key, t('validation.httpsUrl'))
    }
  }

  if (form.file_size_mb.trim()) {
    const megabytes = Number(form.file_size_mb)
    if (!Number.isFinite(megabytes) || megabytes <= 0) {
      fail('file_size_bytes', t('validation.positive'))
    }
  }

  return valid
}

function buildPayload(): AppDownloadPayload {
  const form = activeForm.value
  const megabytes = Number(form.file_size_mb)
  const base = {
    application_name: form.application_name.trim(),
    application_name_ar: form.application_name_ar.trim() || null,
    version_name: form.version_name.trim(),
    version_code: form.version_code.trim() ? Number(form.version_code) : null,
    release_title: form.release_title.trim(),
    release_title_ar: form.release_title_ar.trim() || null,
    description: form.description.trim() || null,
    description_ar: form.description_ar.trim() || null,
    release_notes: form.release_notes.trim() || null,
    release_notes_ar: form.release_notes_ar.trim() || null,
    release_page_url: form.release_page_url.trim() || null,
    github_repository_url: form.github_repository_url.trim() || null,
    github_workflow_url: form.github_workflow_url.trim() || null,
    github_release_url: form.github_release_url.trim() || null,
    build_info: form.build_info.trim() || null,
    minimum_supported_version: form.minimum_supported_version.trim() || null,
    file_size_bytes:
      form.file_size_mb.trim() && Number.isFinite(megabytes) && megabytes > 0
        ? Math.round(megabytes * 1024 * 1024)
        : null,
    release_date: form.release_date || null,
    force_update: form.force_update,
    public_downloads_enabled: form.public_downloads_enabled,
  }

  if (platform.value === 'android') {
    if (form.android_destination_mode === 'direct') {
      return {
        ...base,
        apk_url: form.apk_url.trim() || null,
        distribution_kind: null,
        distribution_url: null,
        ipa_url: null,
        app_store_url: null,
        testflight_url: null,
      }
    }
    return {
      ...base,
      apk_url: form.apk_url.trim() || null,
      distribution_kind: form.android_destination_mode as AppDistributionChannel,
      distribution_url: form.distribution_url.trim(),
      ipa_url: null,
      app_store_url: null,
      testflight_url: null,
    }
  }

  return {
    ...base,
    apk_url: null,
    distribution_kind: form.distribution_kind as AppDistributionChannel,
    distribution_url: form.distribution_url.trim(),
    ipa_url: form.ipa_url.trim() || null,
    app_store_url: form.app_store_url.trim() || null,
    testflight_url: form.testflight_url.trim() || null,
  }
}

function applyServerFieldErrors(caught: ApiError): boolean {
  if (!caught.fields) return false
  const mapped: Record<string, string | null> = {}
  for (const [key, messages] of Object.entries(caught.fields)) {
    mapped[key] = messages[0] ?? null
  }
  fieldErrors.value = mapped
  return true
}

async function refreshAll(): Promise<void> {
  await loadBundle()
  await loadHistory(platform.value === 'ios' ? 'ios' : 'android')
  if (mainTab.value === 'analytics') await loadStatistics()
}

async function save(): Promise<void> {
  if (!validate()) return
  saving.value = true
  try {
    await updateAppDownload(platform.value, buildPayload())
    toast.success(t('platform.appDownloads.saved'))
    await refreshAll()
  } catch (caught) {
    if (caught instanceof ApiError && applyServerFieldErrors(caught)) return
    toast.error(errorMessage(caught))
  } finally {
    saving.value = false
  }
}

async function publishCurrent(): Promise<void> {
  actionBusy.value = true
  try {
    await publishAppDownload(platform.value)
    toast.success(t('platform.appDownloads.published'))
    await refreshAll()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    actionBusy.value = false
  }
}

async function unpublishCurrent(): Promise<void> {
  actionBusy.value = true
  try {
    await unpublishAppDownload(platform.value)
    toast.success(t('platform.appDownloads.unpublished'))
    await refreshAll()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    actionBusy.value = false
  }
}

async function uploadApk(): Promise<void> {
  if (!apkFile.value) return
  apkUploading.value = true
  try {
    await uploadAndroidApk(apkFile.value, currentRelease.value?.id ?? null)
    toast.success(t('platform.appDownloads.apkUploaded'))
    apkFile.value = null
    await refreshAll()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    apkUploading.value = false
  }
}

function onApkFileChange(event: Event): void {
  const input = event.target as HTMLInputElement
  apkFile.value = input.files?.[0] ?? null
}

async function openPreview(): Promise<void> {
  preview.value = null
  previewError.value = null
  previewOpen.value = true
  previewLoading.value = true
  try {
    preview.value = await previewAppDownloads()
  } catch (caught) {
    previewError.value = errorMessage(caught)
  } finally {
    previewLoading.value = false
  }
}

async function copyWorkflowUrl(): Promise<void> {
  const url = activeForm.value.github_workflow_url.trim()
  if (!url) return
  try {
    await navigator.clipboard.writeText(url)
    toast.success(t('platform.appDownloads.copied'))
  } catch {
    toast.warning(t('platform.appDownloads.copyFailed'))
  }
}

function openWorkflowUrl(): void {
  const url = activeForm.value.github_workflow_url.trim()
  if (url) window.open(url, '_blank', 'noopener,noreferrer')
}

function releaseStatusTone(status: AppReleaseStatus) {
  return APP_RELEASE_STATUS[status]?.tone ?? 'neutral'
}

function releaseStatusLabel(status: AppReleaseStatus): string {
  const meta = APP_RELEASE_STATUS[status]
  return meta ? t(meta.key) : status
}

function releaseDestination(release: AppRelease): string {
  if (release.platform === 'android') {
    if (release.destination_type === 'google_play') return t('platform.appDownloads.channelGooglePlay')
    if (release.destination_type === 'other') return t('platform.appDownloads.channelOther')
    if (release.destination_type === 'direct_apk' || release.resolved_download_url) return t('platform.appDownloads.androidDirect')
    return '—'
  }
  if (release.distribution_kind === 'app_store') return t('platform.appDownloads.channelAppStore')
  if (release.distribution_kind === 'testflight') return t('platform.appDownloads.channelTestFlight')
  if (release.distribution_kind === 'other') return t('platform.appDownloads.channelOther')
  return '—'
}

function requestReleaseAction(release: AppRelease, kind: 'publish' | 'unpublish' | 'archive'): void {
  pendingReleaseAction.value = { release, kind }
}

async function confirmReleaseAction(): Promise<void> {
  const pending = pendingReleaseAction.value
  if (!pending) return
  releaseActionBusy.value = true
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
    pendingReleaseAction.value = null
    await refreshAll()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    releaseActionBusy.value = false
  }
}

function onIconFile(event: Event): void {
  const input = event.target as HTMLInputElement
  iconFile.value = input.files?.[0] ?? null
  if (iconFile.value) iconRemove.value = false
}
function onHeroFile(event: Event): void {
  const input = event.target as HTMLInputElement
  heroFile.value = input.files?.[0] ?? null
  if (heroFile.value) heroRemove.value = false
}
function onSocialFile(event: Event): void {
  const input = event.target as HTMLInputElement
  socialFile.value = input.files?.[0] ?? null
  if (socialFile.value) socialRemove.value = false
}

function addScreenshot(): void {
  screenshots.value = [...screenshots.value, { url: '', alt: '', alt_ar: '' }]
}

function removeScreenshot(index: number): void {
  screenshots.value = screenshots.value.filter((_, i) => i !== index)
}

function moveScreenshot(index: number, direction: -1 | 1): void {
  const target = index + direction
  if (target < 0 || target >= screenshots.value.length) return
  const next = [...screenshots.value]
  const temp = next[index]
  next[index] = next[target] as ScreenshotForm
  next[target] = temp as ScreenshotForm
  screenshots.value = next
}

async function savePageSettings(): Promise<void> {
  pageSaving.value = true
  pageFieldErrors.value = {}
  try {
    const cleanedScreens = screenshots.value
      .map((s) => ({ url: s.url.trim() || null, path: s.url.trim() || null, alt: s.alt.trim() || null, alt_ar: s.alt_ar.trim() || null }))
      .filter((s) => s.url || s.alt || s.alt_ar)
    const payload: Parameters<typeof updateMobileAppPageSettings>[0] = {
      page_visible: pageForm.page_visible,
      app_name: pageForm.app_name.trim() || null,
      seo_title: pageForm.seo_title.trim() || null,
      seo_title_ar: pageForm.seo_title_ar.trim() || null,
      seo_description: pageForm.seo_description.trim() || null,
      seo_description_ar: pageForm.seo_description_ar.trim() || null,
      featured_screenshots: cleanedScreens,
    }
    // "remove" by sending empty path is not explicitly supported by controller;
    // we avoid sending null removals except when a new file replaces. Existing
    // assets remain unless replaced. This is a safe no-op for remove toggles.
    if (iconFile.value) payload.app_icon = iconFile.value
    if (heroFile.value) payload.hero_image = heroFile.value
    if (socialFile.value) payload.social_image = socialFile.value
    const updated = await updateMobileAppPageSettings(payload)
    pageSettings.value = updated
    toast.success(t('platform.appDownloads.pageSaved'))
    await loadPageSettings()
  } catch (caught) {
    if (caught instanceof ApiError && caught.fields) {
      const mapped: Record<string, string | null> = {}
      for (const [key, messages] of Object.entries(caught.fields)) mapped[key] = messages[0] ?? null
      pageFieldErrors.value = mapped
    } else {
      toast.error(errorMessage(caught))
    }
  } finally {
    pageSaving.value = false
  }
}

function selectMainTab(value: string): void {
  if (value === 'android' || value === 'ios' || value === 'page' || value === 'analytics') {
    mainTab.value = value
  }
}

watch(mainTab, async (tab) => {
  clearErrors()
  if (tab === 'android' || tab === 'ios') {
    if (history[tab].length === 0 && !historyLoading[tab]) {
      await loadHistory(tab)
    }
  }
  if (tab === 'page' && !pageSettings.value && !pageLoading.value) {
    await loadPageSettings()
  }
  if (tab === 'analytics' && !stats.value && !statsLoading.value) {
    await loadStatistics()
  }
})

watch(platform, () => {
  clearErrors()
})

const analyticsMaxDaily = computed(() => Math.max(1, ...(stats.value?.daily_downloads ?? []).map((d) => d.downloads)))

onMounted(async () => {
  await loadBundle()
  await loadHistory('android')
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader
      :title="t('platform.appDownloads.title')"
      :description="t('platform.appDownloads.subtitle')"
    >
      <template #actions>
        <BaseButton variant="secondary" :icon="Eye" @click="openPreview">
          {{ t('platform.appDownloads.preview') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('error.title')">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <span>{{ error }}</span>
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadBundle">
          {{ t('action.retry') }}
        </BaseButton>
      </div>
    </BaseAlert>

    <div class="surface overflow-hidden">
      <div class="border-b border-line px-4 pt-3 sm:px-5">
        <BaseTabs :model-value="mainTab" :tabs="mainTabs" @update:model-value="selectMainTab" />
      </div>

      <!-- Platform tabs: Android / iOS -->
      <template v-if="mainTab === 'android' || mainTab === 'ios'">
        <div v-if="loading" class="flex items-center gap-2 p-8 text-muted" role="status">
          <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
          <span>{{ t('state.loading') }}</span>
        </div>

        <div v-else class="space-y-6 p-4 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-line bg-surface-2 p-4">
            <div class="flex items-start gap-3">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <AndroidBrandIcon v-if="platform === 'android'" :size="22" />
                <AppleBrandIcon v-else :size="22" />
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <p class="font-semibold text-ink">
                    {{ platform === 'android' ? t('platform.appReleases.platformAndroid') : t('platform.appDownloads.tabIos') }}
                  </p>
                  <BaseBadge :tone="statusBadge.tone" :dot="statusBadge.dot">{{ statusBadge.label }}</BaseBadge>
                </div>
                <p class="mt-0.5 text-small text-muted">
                  <template v-if="currentRelease">
                    {{ t('platform.appReleases.currentVersion', { version: currentRelease.version_name }) }}
                    · {{ t('platform.appReleases.currentDownloads', { count: currentRelease.downloads_count }) }}
                    <template v-if="currentRelease.published_at"> · {{ t('platform.appDownloads.publishedAt', { date: formatDateTime(currentRelease.published_at) }) }}</template>
                  </template>
                  <template v-else>{{ t('platform.appDownloads.notConfiguredHint') }}</template>
                </p>
              </div>
            </div>

            <div v-if="canManage" class="flex flex-wrap items-center gap-2">
              <BaseButton v-if="!isPublished" :icon="Rocket" :disabled="actionBusy || !currentRelease" @click="publishCurrent">
                {{ t('platform.appReleases.publish') }}
              </BaseButton>
              <BaseButton v-else variant="secondary" :icon="EyeOff" :disabled="actionBusy" @click="unpublishCurrent">
                {{ t('platform.appReleases.unpublish') }}
              </BaseButton>
            </div>
          </div>

          <section class="space-y-4">
            <div>
              <h2 class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.distributionTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.distributionHint') }}</p>
            </div>

            <template v-if="platform === 'android'">
              <BaseSelect
                v-model="activeForm.android_destination_mode"
                :label="t('platform.appDownloads.destinationMode')"
                :hint="t('platform.appDownloads.destinationModeHint')"
                :options="androidModeChoices"
              />

              <template v-if="activeForm.android_destination_mode === 'direct'">
                <BaseInput
                  v-model="activeForm.apk_url"
                  type="url"
                  :label="t('platform.appReleases.apkUrl')"
                  :hint="currentRelease?.uploaded_apk_path ? t('platform.appDownloads.apkUrlOrUploadHint') : t('platform.appReleases.apkUrlHint')"
                  :error="fieldError('apk_url')"
                  maxlength="2048"
                  placeholder="https://example.com/app-release.apk"
                />

                <div v-if="canManage" class="rounded-xl border border-line bg-surface-2 p-4">
                  <div class="flex items-start justify-between gap-3">
                    <div>
                      <p class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.apkUploadTitle') }}</p>
                      <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.apkUploadHint') }}</p>
                    </div>
                    <span v-if="currentRelease?.uploaded_apk_name" class="rounded-full bg-brand-soft px-2 py-0.5 text-caption font-medium text-brand-ink">
                      {{ t('platform.appDownloads.apkAttached') }}
                    </span>
                  </div>
                  <div v-if="currentRelease?.uploaded_apk_name" class="mt-3 text-small text-muted">
                    <span class="font-medium text-ink">{{ currentRelease.uploaded_apk_name }}</span>
                    <span v-if="!currentRelease.resolved_download_url" class="ms-2 text-warning-ink">· {{ t('platform.appDownloads.apkNotPublic') }}</span>
                  </div>
                  <div class="mt-4 flex flex-wrap items-end gap-3">
                    <label class="block flex-1 min-w-[14rem]">
                      <span class="mb-1 block text-sm font-medium text-ink">{{ t('platform.appDownloads.apkFile') }}</span>
                      <input
                        type="file"
                        accept=".apk,application/vnd.android.package-archive"
                        class="block w-full text-sm text-muted file:me-3 file:rounded-lg file:border-0 file:bg-brand-soft file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-ink"
                        @change="onApkFileChange"
                      />
                    </label>
                    <BaseButton :icon="Upload" :loading="apkUploading" :disabled="!apkFile" @click="uploadApk">
                      {{ t('platform.appDownloads.uploadApk') }}
                    </BaseButton>
                  </div>
                  <p class="mt-2 text-caption text-subtle">{{ t('platform.appDownloads.apkUploadNote') }}</p>
                </div>
              </template>

              <template v-else>
                <BaseAlert tone="info" :title="t('platform.appDownloads.androidStoreTitle')">
                  {{ t('platform.appDownloads.androidStoreBody') }}
                </BaseAlert>
                <BaseInput
                  v-model="activeForm.distribution_url"
                  type="url"
                  :label="t('platform.appDownloads.storeUrl')"
                  :hint="activeForm.android_destination_mode === 'google_play' ? t('platform.appDownloads.googlePlayUrlHint') : t('platform.appDownloads.otherUrlHint')"
                  :error="fieldError('distribution_url')"
                  maxlength="2048"
                  :placeholder="activeForm.android_destination_mode === 'google_play' ? 'https://play.google.com/store/apps/details?id=…' : 'https://…'"
                  required
                />
              </template>
            </template>

            <template v-else>
              <BaseAlert tone="info" :title="t('platform.appDownloads.iosGuidanceTitle')">
                {{ t('platform.appDownloads.iosGuidanceBody') }}
              </BaseAlert>
              <div class="grid gap-4 sm:grid-cols-2">
                <BaseSelect
                  v-model="activeForm.distribution_kind"
                  :label="t('platform.appDownloads.distributionKind')"
                  :hint="t('platform.appDownloads.distributionKindHint')"
                  :options="iosChannelChoices"
                  :error="fieldError('distribution_kind')"
                />
                <BaseInput
                  v-model="activeForm.distribution_url"
                  type="url"
                  :label="t('platform.appDownloads.distributionUrl')"
                  :hint="t('platform.appDownloads.distributionUrlHint')"
                  :error="fieldError('distribution_url')"
                  maxlength="2048"
                  placeholder="https://apps.apple.com/app/id000000000"
                  required
                />
              </div>
              <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput v-model="activeForm.app_store_url" type="url" :label="t('platform.appDownloads.appStoreUrl')" :error="fieldError('app_store_url')" maxlength="2048" placeholder="https://apps.apple.com/app/id000000000" />
                <BaseInput v-model="activeForm.testflight_url" type="url" :label="t('platform.appDownloads.testflightUrl')" :error="fieldError('testflight_url')" maxlength="2048" placeholder="https://testflight.apple.com/join/…" />
              </div>
              <BaseInput v-model="activeForm.ipa_url" type="url" :label="t('platform.appDownloads.ipaUrl')" :hint="t('platform.appDownloads.ipaUrlHint')" :error="fieldError('ipa_url')" maxlength="2048" />
            </template>

            <BaseInput v-model="activeForm.release_page_url" type="url" :label="t('platform.appReleases.releasePageUrl')" :hint="t('platform.appReleases.releasePageUrlHint')" :error="fieldError('release_page_url')" maxlength="2048" />
            <BaseSwitch v-model="activeForm.public_downloads_enabled" :label="t('platform.appReleases.publicDownloads')" :hint="t('platform.appReleases.publicDownloadsHint')" />
          </section>

          <section class="space-y-4 border-t border-line pt-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Workflow class="size-4 text-muted" aria-hidden="true" />
                  {{ t('platform.appDownloads.githubTitle') }}
                </h2>
                <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.githubHint') }}</p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <BaseButton size="sm" variant="secondary" :icon="ExternalLink" :disabled="!activeForm.github_workflow_url.trim()" @click="openWorkflowUrl">{{ t('platform.appDownloads.openGithubActions') }}</BaseButton>
                <BaseButton size="sm" variant="secondary" :icon="Copy" :disabled="!activeForm.github_workflow_url.trim()" @click="copyWorkflowUrl">{{ t('platform.appDownloads.copyWorkflowUrl') }}</BaseButton>
              </div>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="activeForm.github_repository_url" type="url" :label="t('platform.appDownloads.githubRepositoryUrl')" :error="fieldError('github_repository_url')" maxlength="2048" />
              <BaseInput v-model="activeForm.github_workflow_url" type="url" :label="t('platform.appDownloads.githubWorkflowUrl')" :error="fieldError('github_workflow_url')" maxlength="2048" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="activeForm.github_release_url" type="url" :label="t('platform.appDownloads.githubReleaseUrl')" :error="fieldError('github_release_url')" maxlength="2048" />
              <BaseInput v-model="activeForm.build_info" :label="t('platform.appDownloads.buildInfo')" :hint="t('platform.appDownloads.buildInfoHint')" :error="fieldError('build_info')" maxlength="255" />
            </div>
          </section>

          <section class="space-y-4 border-t border-line pt-5">
            <div>
              <h2 class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.releaseTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.releaseHint') }}</p>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="activeForm.application_name" :label="t('platform.appReleases.applicationName')" :error="fieldError('application_name')" maxlength="120" required />
              <BaseInput v-model="activeForm.application_name_ar" :label="t('platform.appReleases.applicationNameAr')" :hint="t('platform.appReleases.arabicHint')" :error="fieldError('application_name_ar')" maxlength="120" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="activeForm.version_name" :label="t('platform.appReleases.versionName')" :hint="t('platform.appReleases.versionNameHint')" :error="fieldError('version_name')" maxlength="40" required />
              <BaseInput v-if="platform === 'android'" v-model="activeForm.version_code" type="number" min="1" step="1" :label="t('platform.appReleases.versionCode')" :hint="t('platform.appReleases.versionCodeHint')" :error="fieldError('version_code')" />
              <BaseInput v-else v-model="activeForm.minimum_supported_version" :label="t('platform.appReleases.minimumSupportedVersion')" :hint="t('platform.appReleases.minimumSupportedVersionHint')" :error="fieldError('minimum_supported_version')" maxlength="40" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="activeForm.release_title" :label="t('platform.appReleases.releaseTitle')" :error="fieldError('release_title')" maxlength="200" required />
              <BaseInput v-model="activeForm.release_title_ar" :label="t('platform.appReleases.releaseTitleAr')" :error="fieldError('release_title_ar')" maxlength="200" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseTextarea v-model="activeForm.description" :label="t('platform.appReleases.description')" :error="fieldError('description')" :rows="3" :maxlength="5000" />
              <BaseTextarea v-model="activeForm.description_ar" :label="t('platform.appReleases.descriptionAr')" :error="fieldError('description_ar')" :rows="3" :maxlength="5000" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseTextarea v-model="activeForm.release_notes" :label="t('platform.appReleases.releaseNotes')" :hint="t('platform.appReleases.releaseNotesHint')" :error="fieldError('release_notes')" :rows="5" :maxlength="20000" />
              <BaseTextarea v-model="activeForm.release_notes_ar" :label="t('platform.appReleases.releaseNotesAr')" :error="fieldError('release_notes_ar')" :rows="5" :maxlength="20000" />
            </div>
            <div class="grid gap-4 sm:grid-cols-3">
              <BaseInput v-if="platform === 'android'" v-model="activeForm.minimum_supported_version" :label="t('platform.appReleases.minimumSupportedVersion')" :hint="t('platform.appReleases.minimumSupportedVersionHint')" :error="fieldError('minimum_supported_version')" maxlength="40" />
              <BaseInput v-model="activeForm.file_size_mb" type="number" min="0" step="0.1" :label="t('platform.appReleases.fileSize')" :hint="t('platform.appReleases.fileSizeHint')" :error="fieldError('file_size_bytes')" />
              <BaseInput v-model="activeForm.release_date" type="date" :label="t('platform.appReleases.releaseDate')" :error="fieldError('release_date')" />
              <BaseSwitch v-if="platform === 'ios'" v-model="activeForm.force_update" :label="t('platform.appReleases.forceUpdate')" :hint="t('platform.appReleases.forceUpdateHint')" />
            </div>
            <BaseSwitch v-if="platform === 'android'" v-model="activeForm.force_update" :label="t('platform.appReleases.forceUpdate')" :hint="t('platform.appReleases.forceUpdateHint')" />
          </section>

          <div v-if="canManage" class="flex justify-end border-t border-line pt-5">
            <BaseButton :icon="Save" :loading="saving" @click="save">
              {{ t('platform.appDownloads.save') }}
            </BaseButton>
          </div>

          <!-- Release history -->
          <section class="space-y-4 border-t border-line pt-5">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-semibold text-ink">
                  <History class="size-4 text-muted" aria-hidden="true" />
                  {{ t('platform.appDownloads.historyTitle') }}
                </h2>
                <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.historyHint') }}</p>
              </div>
              <BaseButton size="sm" variant="secondary" :icon="RefreshCw" :loading="historyLoading[platform]" @click="loadHistory(platform)">
                {{ t('action.refresh') }}
              </BaseButton>
            </div>

            <BaseAlert v-if="historyError[platform]" tone="danger" :title="t('error.title')">
              {{ historyError[platform] }}
            </BaseAlert>

            <BaseTable v-else :columns="historyColumns" :rows="history[platform]" :loading="historyLoading[platform]">
              <tr v-for="release in history[platform]" :key="release.id" class="border-b border-line">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <span class="font-medium text-ink">{{ release.version_name }}</span>
                    <BaseBadge v-if="release.status === 'published'" tone="success" size="sm">{{ t('platform.appDownloads.currentActive') }}</BaseBadge>
                  </div>
                  <p class="text-small text-muted">{{ release.release_title || '—' }}</p>
                </td>
                <td class="px-4 py-3">
                  <BaseBadge :tone="releaseStatusTone(release.status)">{{ releaseStatusLabel(release.status) }}</BaseBadge>
                </td>
                <td class="px-4 py-3 text-small text-muted">{{ releaseDestination(release) }}</td>
                <td class="px-4 py-3 text-end tabular-nums text-small text-ink">{{ formatNumber(release.downloads_count ?? 0) }}</td>
                <td class="px-4 py-3 text-small text-muted">{{ release.updated_at ? formatDateTime(release.updated_at) : '—' }}</td>
                <td class="px-4 py-3">
                  <div class="flex flex-wrap justify-end gap-2">
                    <BaseButton v-if="canManage && release.status !== 'published'" size="sm" variant="secondary" :icon="Rocket" @click="requestReleaseAction(release, 'publish')">{{ t('platform.appReleases.publish') }}</BaseButton>
                    <BaseButton v-if="canManage && release.status === 'published'" size="sm" variant="secondary" :icon="EyeOff" @click="requestReleaseAction(release, 'unpublish')">{{ t('platform.appReleases.unpublish') }}</BaseButton>
                    <BaseButton v-if="canManage && release.status !== 'archived'" size="sm" variant="secondary" :icon="Archive" @click="requestReleaseAction(release, 'archive')">{{ t('action.archive') }}</BaseButton>
                  </div>
                </td>
              </tr>
              <template #empty>
                <div class="px-4 py-8 text-center text-sm text-muted">{{ t('platform.appDownloads.historyEmpty') }}</div>
              </template>
            </BaseTable>
          </section>
        </div>
      </template>

      <!-- Page settings tab -->
      <template v-else-if="mainTab === 'page'">
        <div v-if="pageLoading && !pageSettings" class="flex items-center gap-2 p-8 text-muted" role="status">
          <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
          <span>{{ t('state.loading') }}</span>
        </div>

        <BaseAlert v-else-if="pageError" tone="danger" :title="t('error.title')" class="m-4 sm:m-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span>{{ pageError }}</span>
            <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadPageSettings">{{ t('action.retry') }}</BaseButton>
          </div>
        </BaseAlert>

        <div v-else class="space-y-8 p-4 sm:p-6">
          <section class="space-y-4">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink"><Settings class="size-4 text-muted" />{{ t('platform.appDownloads.pageGeneralTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.pageGeneralHint') }}</p>
            </div>
            <BaseSwitch v-model="pageForm.page_visible" :label="t('platform.appDownloads.pageVisible')" :hint="t('platform.appDownloads.pageVisibleHint')" />
            <BaseInput v-model="pageForm.app_name" :label="t('platform.appDownloads.pageAppName')" :hint="t('platform.appDownloads.pageAppNameHint')" maxlength="120" />
          </section>

          <section class="space-y-4 border-t border-line pt-5">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink"><ImageIcon class="size-4 text-muted" />{{ t('platform.appDownloads.brandingTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.brandingHint') }}</p>
            </div>
            <div class="grid gap-6 md:grid-cols-3">
              <div class="space-y-2">
                <p class="text-sm font-medium text-ink">{{ t('platform.appDownloads.appIcon') }}</p>
                <img v-if="pageSettings?.app_icon_url" :src="pageSettings.app_icon_url" alt="" class="size-16 rounded-xl border border-line object-cover" />
                <input type="file" accept="image/*" class="block w-full text-sm text-muted file:me-2 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm" @change="onIconFile" />
                <p v-if="iconFile" class="text-caption text-subtle">{{ iconFile.name }}</p>
              </div>
              <div class="space-y-2">
                <p class="text-sm font-medium text-ink">{{ t('platform.appDownloads.heroImage') }}</p>
                <img v-if="pageSettings?.hero_image_url" :src="pageSettings.hero_image_url" alt="" class="h-20 w-auto rounded-xl border border-line object-cover" />
                <input type="file" accept="image/*" class="block w-full text-sm text-muted file:me-2 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm" @change="onHeroFile" />
                <p v-if="heroFile" class="text-caption text-subtle">{{ heroFile.name }}</p>
              </div>
              <div class="space-y-2">
                <p class="text-sm font-medium text-ink">{{ t('platform.appDownloads.socialImage') }}</p>
                <img v-if="pageSettings?.social_image_url" :src="pageSettings.social_image_url" alt="" class="h-20 w-auto rounded-xl border border-line object-cover" />
                <input type="file" accept="image/*" class="block w-full text-sm text-muted file:me-2 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1.5 file:text-sm" @change="onSocialFile" />
                <p v-if="socialFile" class="text-caption text-subtle">{{ socialFile.name }}</p>
              </div>
            </div>
          </section>

          <section class="space-y-4 border-t border-line pt-5">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 class="flex items-center gap-2 text-sm font-semibold text-ink"><Smartphone class="size-4 text-muted" />{{ t('platform.appDownloads.screenshotsTitle') }}</h2>
                <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.screenshotsHint') }}</p>
              </div>
              <BaseButton v-if="canManage" size="sm" variant="secondary" :icon="Plus" @click="addScreenshot">{{ t('platform.appDownloads.addScreenshot') }}</BaseButton>
            </div>

            <BaseAlert v-if="screenshots.length === 0" tone="info">{{ t('platform.appDownloads.screenshotsEmpty') }}</BaseAlert>

            <div v-else class="space-y-3">
              <div v-for="(shot, index) in screenshots" :key="index" class="rounded-xl border border-line bg-surface-2 p-4">
                <div class="flex items-start justify-between gap-3">
                  <p class="text-sm font-medium text-ink">{{ t('platform.appDownloads.screenshotItem', { index: index + 1 }) }}</p>
                  <div class="flex items-center gap-1">
                    <BaseButton size="sm" variant="secondary" :disabled="index === 0" @click="moveScreenshot(index, -1)">↑</BaseButton>
                    <BaseButton size="sm" variant="secondary" :disabled="index === screenshots.length - 1" @click="moveScreenshot(index, 1)">↓</BaseButton>
                    <BaseButton size="sm" variant="secondary" :icon="Trash2" @click="removeScreenshot(index)">{{ t('action.remove') }}</BaseButton>
                  </div>
                </div>
                <div class="mt-3 grid gap-3 sm:grid-cols-3">
                  <BaseInput v-model="shot.url" type="url" :label="t('platform.appDownloads.screenshotUrl')" :hint="t('platform.appDownloads.screenshotUrlHint')" maxlength="2048" class="sm:col-span-3" />
                  <BaseInput v-model="shot.alt" :label="t('platform.appDownloads.screenshotAltEn')" maxlength="255" class="sm:col-span-1" />
                  <BaseInput v-model="shot.alt_ar" :label="t('platform.appDownloads.screenshotAltAr')" maxlength="255" class="sm:col-span-1" />
                </div>
              </div>
            </div>
          </section>

          <section class="space-y-4 border-t border-line pt-5">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink"><Globe class="size-4 text-muted" />{{ t('platform.appDownloads.seoTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.seoHint') }}</p>
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseInput v-model="pageForm.seo_title" :label="t('platform.appDownloads.seoTitleEn')" maxlength="160" />
              <BaseInput v-model="pageForm.seo_title_ar" :label="t('platform.appDownloads.seoTitleAr')" maxlength="160" />
            </div>
            <div class="grid gap-4 sm:grid-cols-2">
              <BaseTextarea v-model="pageForm.seo_description" :label="t('platform.appDownloads.seoDescriptionEn')" :rows="3" :maxlength="320" />
              <BaseTextarea v-model="pageForm.seo_description_ar" :label="t('platform.appDownloads.seoDescriptionAr')" :rows="3" :maxlength="320" />
            </div>
          </section>

          <div v-if="canManage" class="flex justify-end border-t border-line pt-5">
            <BaseButton :icon="Save" :loading="pageSaving" @click="savePageSettings">{{ t('platform.appDownloads.savePageSettings') }}</BaseButton>
          </div>
        </div>
      </template>

      <!-- Analytics tab -->
      <template v-else>
        <div v-if="statsLoading && !stats" class="flex items-center gap-2 p-8 text-muted" role="status">
          <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
          <span>{{ t('state.loading') }}</span>
        </div>

        <BaseAlert v-else-if="statsError" tone="danger" :title="t('error.title')" class="m-4 sm:m-6">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span>{{ statsError }}</span>
            <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="loadStatistics">{{ t('action.retry') }}</BaseButton>
          </div>
        </BaseAlert>

        <div v-else class="space-y-6 p-4 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 class="flex items-center gap-2 text-sm font-semibold text-ink"><BarChart3 class="size-4 text-muted" />{{ t('platform.appDownloads.analyticsTitle') }}</h2>
              <p class="mt-0.5 text-caption text-subtle">{{ t('platform.appDownloads.analyticsHint') }}</p>
            </div>
            <BaseButton size="sm" variant="secondary" :icon="RefreshCw" :loading="statsLoading" @click="loadStatistics">{{ t('action.refresh') }}</BaseButton>
          </div>

          <BaseAlert tone="info">{{ t('platform.appDownloads.analyticsClicksNote') }}</BaseAlert>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div class="surface p-4">
              <p class="text-small text-muted">{{ t('platform.appReleases.statsDownloads') }}</p>
              <p class="mt-1 text-h3 font-semibold tabular-nums text-ink">{{ formatNumber(stats?.downloads_total ?? 0) }}</p>
            </div>
            <div class="surface p-4">
              <p class="text-small text-muted">{{ t('platform.appReleases.statsLast7') }}</p>
              <p class="mt-1 text-h3 font-semibold tabular-nums text-ink">{{ formatNumber(stats?.downloads_last_7_days ?? 0) }}</p>
            </div>
            <div class="surface p-4">
              <p class="text-small text-muted">{{ t('platform.appReleases.statsLast30') }}</p>
              <p class="mt-1 text-h3 font-semibold tabular-nums text-ink">{{ formatNumber(stats?.downloads_last_30_days ?? 0) }}</p>
            </div>
            <div class="surface p-4">
              <p class="text-small text-muted">{{ t('platform.appDownloads.statsReleasesTotal') }}</p>
              <p class="mt-1 text-h3 font-semibold tabular-nums text-ink">{{ formatNumber(stats?.releases_total ?? 0) }}</p>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section class="surface p-4">
              <h3 class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.byPlatform') }}</h3>
              <dl class="mt-3 space-y-2">
                <div v-for="(count, key) in (stats?.downloads_by_platform ?? { android: 0, ios: 0 })" :key="String(key)" class="flex items-center justify-between gap-3 text-small">
                  <dt class="text-muted">{{ key === 'android' ? t('platform.appReleases.platformAndroid') : key === 'ios' ? t('platform.appDownloads.tabIos') : String(key) }}</dt>
                  <dd class="font-semibold tabular-nums text-ink">{{ formatNumber(Number(count || 0)) }}</dd>
                </div>
              </dl>
            </section>

            <section class="surface p-4">
              <h3 class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.byDestination') }}</h3>
              <div v-if="Object.keys(stats?.downloads_by_destination ?? {}).length === 0" class="mt-3 text-small text-muted">{{ t('platform.appDownloads.noAnalyticsYet') }}</div>
              <dl v-else class="mt-3 space-y-2">
                <div v-for="(count, key) in (stats?.downloads_by_destination ?? {})" :key="String(key)" class="flex items-center justify-between gap-3 text-small">
                  <dt class="text-muted">{{ String(key) }}</dt>
                  <dd class="font-semibold tabular-nums text-ink">{{ formatNumber(Number(count || 0)) }}</dd>
                </div>
              </dl>
            </section>
          </div>

          <section class="surface p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.appDownloads.dailyTitle') }}</h3>
            <div v-if="!(stats?.daily_downloads?.length)" class="mt-3 text-small text-muted">{{ t('platform.appDownloads.noAnalyticsYet') }}</div>
            <div v-else class="mt-4 flex items-end gap-1.5 overflow-x-auto pb-1">
              <div v-for="point in stats!.daily_downloads" :key="point.date" class="flex min-w-6 flex-1 flex-col items-center gap-1">
                <div class="flex h-24 w-full items-end">
                  <div class="w-full rounded-t bg-brand-600/70" :style="{ height: `${Math.max(4, (point.downloads / analyticsMaxDaily) * 100)}%` }" :title="`${point.date}: ${point.downloads}`" />
                </div>
                <span class="text-[10px] text-subtle">{{ point.date.slice(5) }}</span>
              </div>
            </div>
          </section>

          <section class="surface p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platform.appReleases.topTitle') }}</h3>
            <div v-if="!(stats?.top_releases?.length)" class="mt-3 text-small text-muted">{{ t('platform.appReleases.topEmpty') }}</div>
            <ul v-else class="mt-3 divide-y divide-line">
              <li v-for="release in stats!.top_releases" :key="release.id" class="flex items-center justify-between gap-3 py-2 text-small">
                <span class="min-w-0 truncate text-ink">{{ release.release_title }} <span class="text-muted">· {{ release.version_name }}</span></span>
                <span class="shrink-0 font-semibold tabular-nums text-ink">{{ formatNumber(release.downloads_count) }}</span>
              </li>
            </ul>
          </section>
        </div>
      </template>
    </div>

    <!-- Preview modal -->
    <BaseModal :open="previewOpen" :title="t('platform.appDownloads.previewTitle')" size="lg" @close="previewOpen = false">
      <div v-if="previewLoading" class="flex items-center gap-2 py-8 text-muted" role="status">
        <RefreshCw class="size-4 animate-spin" aria-hidden="true" />
        <span>{{ t('state.loading') }}</span>
      </div>
      <BaseAlert v-else-if="previewError" tone="danger" :title="t('error.title')">{{ previewError }}</BaseAlert>
      <div v-else-if="preview" class="space-y-4">
        <p class="text-small text-muted">{{ t('platform.appDownloads.previewBody') }}</p>
        <div v-for="slot in [{ key: 'android', entry: preview.android }, { key: 'ios', entry: preview.ios }]" :key="slot.key">
          <div v-if="slot.entry" class="rounded-xl border border-line bg-surface-2 p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="flex items-start gap-3">
                <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
                  <AndroidBrandIcon v-if="slot.key === 'android'" :size="20" />
                  <AppleBrandIcon v-else :size="20" />
                </span>
                <div>
                  <p class="font-semibold text-ink">{{ slot.entry.release_title }}</p>
                  <p class="mt-0.5 text-small text-muted">{{ slot.entry.name }} · {{ t('platform.appReleases.currentVersion', { version: slot.entry.version }) }} · {{ formatBytes(slot.entry.file_size_bytes) }}</p>
                </div>
              </div>
              <BaseBadge v-if="slot.entry.available" tone="success" dot>{{ t('platform.appReleases.previewDownloadable') }}</BaseBadge>
              <BaseBadge v-else-if="slot.entry.downloads_enabled" tone="neutral">{{ t('platform.appReleases.previewUnpublished') }}</BaseBadge>
              <BaseBadge v-else tone="warning" dot>{{ t('platform.appReleases.previewPaused') }}</BaseBadge>
            </div>
            <p v-if="slot.entry.description" class="mt-3 text-small text-ink">{{ slot.entry.description }}</p>
            <p v-if="slot.entry.download_url" class="mt-3 truncate font-mono text-caption text-subtle">{{ slot.entry.download_url }}</p>
          </div>
          <p v-else class="rounded-xl border border-dashed border-line bg-surface-2 p-4 text-small text-muted">{{ t('platform.appDownloads.previewEmptyPlatform') }}</p>
        </div>
      </div>
      <template #footer>
        <BaseButton variant="secondary" @click="previewOpen = false">{{ t('action.close') }}</BaseButton>
        <BaseButton to="/download" target="_blank" :icon="Download">{{ t('platform.appReleases.previewOpenPage') }}</BaseButton>
      </template>
    </BaseModal>

    <!-- Release action confirm -->
    <BaseModal
      :open="pendingReleaseAction !== null"
      :title="pendingReleaseAction?.kind === 'publish' ? t('platform.appReleases.publishTitle') : pendingReleaseAction?.kind === 'unpublish' ? t('platform.appReleases.unpublishTitle') : t('platform.appReleases.archiveTitle')"
      size="sm"
      @close="pendingReleaseAction = null"
    >
      <p class="text-small text-muted">
        <template v-if="pendingReleaseAction?.kind === 'publish'">{{ t('platform.appDownloads.historyPublishBody', { version: pendingReleaseAction.release.version_name }) }}</template>
        <template v-else-if="pendingReleaseAction?.kind === 'unpublish'">{{ t('platform.appReleases.unpublishBody') }}</template>
        <template v-else>{{ t('platform.appReleases.archiveBody') }}</template>
      </p>
      <template #footer>
        <BaseButton variant="secondary" @click="pendingReleaseAction = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="releaseActionBusy" @click="confirmReleaseAction">{{ t('action.confirm') }}</BaseButton>
      </template>
    </BaseModal>

    <p v-if="mainTab === 'android' || mainTab === 'ios'" class="flex items-center gap-2 text-caption text-subtle">
      <Info class="size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ currentRelease ? t('platform.appDownloads.lastUpdated', { date: formatDateTime(currentRelease.updated_at) }) : t('platform.appDownloads.notConfiguredHint') }}</span>
    </p>
  </div>
</template>
