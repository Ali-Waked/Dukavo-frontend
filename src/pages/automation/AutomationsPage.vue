<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import ContextualHelpLink from '@/components/help/ContextualHelpLink.vue'
import {
  Activity,
  CheckCircle2,
  Clock,
  Filter,
  Globe,
  Layers,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useDebounce } from '@/composables/useDebounce'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import FiltersBottomSheet from '@/components/ui/FiltersBottomSheet.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BasePagination from '@/components/ui/BasePagination.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import type { TableColumn } from '@/components/ui/BaseTable.vue'
import ResponsiveTable from '@/components/ui/ResponsiveTable.vue'
import BaseTabs, { type TabItem } from '@/components/ui/BaseTabs.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import AITranslationAssistant from '@/components/translation/AITranslationAssistant.vue'
import {
  applyAutomationInstallationUpdate,
  createAutomationRule,
  deleteAutomationRule,
  disableAutomationInstallation,
  enableAutomationInstallation,
  fetchAutomationInstallationPreview,
  fetchAutomationInstallations,
  fetchAutomationMeta,
  fetchAutomationRules,
  fetchAutomationRun,
  fetchAutomationRuns,
  fetchAutomationTasks,
  fetchAutomationTemplates,
  installAutomationTemplate,
  removeAutomationInstallation,
  retryAutomationRun,
  updateAutomationInstallation,
  updateAutomationRule,
  updateAutomationTask,
} from '@/services/automationService'
import { fetchStores } from '@/services/storeService'
import type { Paginated } from '@/types/api'
import type {
  AutomationAction,
  AutomationActionConfig,
  AutomationActionType,
  AutomationCondition,
  AutomationConfigurationField,
  AutomationInstallation,
  AutomationMeta,
  AutomationRule,
  AutomationRuleStatus,
  AutomationRun,
  AutomationRunLogLevel,
  AutomationRunStatus,
  AutomationTask,
  AutomationTaskPriority,
  AutomationTaskStatus,
  AutomationTemplate,
  AutomationTrigger,
  AutomationTriggerDefinition,
  AutomationUpdatePreview,
} from '@/types/automation'
import type { Store } from '@/types/catalogue'
import { formatDateTime, formatRelative } from '@/utils/format'

/**
 * Automations are expressed as data, never code.
 *
 * The editor renders its trigger fields, operators and action controls from the
 * server's meta endpoint, then submits the same shape the engine evaluates. A
 * rule is created paused until the merchant deliberately activates it.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const PER_PAGE = 15

const canManage = computed(() => auth.can('automation.manage'))

function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof ApiError && caught.message ? caught.message : fallback
}

/* ---------------------------------------------------------------- meta */

const meta = ref<AutomationMeta | null>(null)
const stores = ref<Store[]>([])
const metaLoading = ref(true)

async function loadMeta(): Promise<void> {
  metaLoading.value = true

  try {
    const [definitions, storeList] = await Promise.all([
      fetchAutomationMeta(),
      fetchStores({ activeOnly: true }),
    ])
    meta.value = definitions
    stores.value = storeList
  } catch {
    // The list still works; the rule editor explains that definitions failed.
  } finally {
    metaLoading.value = false
  }
}

const triggerDefinitions = computed(() => meta.value?.triggers ?? [])

function triggerDefinition(key: string): AutomationTriggerDefinition | undefined {
  return triggerDefinitions.value.find((trigger) => trigger.key === key)
}

const storeOptions = computed(() => [
  { value: '', label: t('automation.allStores') },
  ...stores.value.map((store) => ({ value: String(store.id), label: store.name })),
])

/* ---------------------------------------------------------------- tabs */

const tab = ref<'rules' | 'library' | 'runs' | 'tasks'>('rules')

const tabs = computed<TabItem[]>(() => [
  { key: 'rules', label: t('automation.rules') },
  { key: 'library', label: t('automation.library') },
  { key: 'runs', label: t('automation.runs') },
  { key: 'tasks', label: t('automation.tasks') },
])

/* --------------------------------------------------------------- rules */

const rules = ref<AutomationRule[]>([])
const ruleMeta = ref<Paginated<AutomationRule>['meta'] | null>(null)
const rulesLoading = ref(true)
const rulesError = ref<string | null>(null)
const rulePage = ref(1)
const ruleSearch = ref('')
const debouncedRuleSearch = useDebounce(ruleSearch, 300)
const ruleStatus = ref('')
const ruleTrigger = ref('')
const togglingId = ref<number | null>(null)

/* The mobile filter sheet edits drafts; Apply commits them to the live filters
   the watchers below already observe. */
const rulesSheetOpen = ref(false)
const ruleDraft = reactive({ status: '', trigger: '' })
const activeRuleFilterCount = computed(() => Number(!!ruleStatus.value) + Number(!!ruleTrigger.value))

function openRulesSheet(): void {
  ruleDraft.status = ruleStatus.value
  ruleDraft.trigger = ruleTrigger.value
  rulesSheetOpen.value = true
}

function applyRulesSheet(): void {
  ruleStatus.value = ruleDraft.status
  ruleTrigger.value = ruleDraft.trigger
  rulesSheetOpen.value = false
}

function resetRulesSheet(): void {
  resetRuleFilters()
  ruleDraft.status = ''
  ruleDraft.trigger = ''
  rulesSheetOpen.value = false
}

const ruleColumns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('automation.rule') },
  { key: 'trigger', label: t('automation.trigger') },
  { key: 'store', label: t('common.store') },
  { key: 'status', label: t('common.status') },
  { key: 'last_run', label: t('automation.lastRun') },
  { key: 'actions', label: '', align: 'end', width: '72px' },
])

const ruleStatusOptions = computed(() => [
  { value: '', label: t('automation.allStatuses') },
  { value: 'active', label: t('automation.statusActive') },
  { value: 'paused', label: t('automation.statusPaused') },
])

const triggerOptions = computed(() => [
  { value: '', label: t('automation.allTriggers') },
  ...triggerDefinitions.value.map((trigger) => ({ value: trigger.key, label: trigger.label })),
])

async function loadRules(): Promise<void> {
  rulesLoading.value = true
  rulesError.value = null

  try {
    const result = await fetchAutomationRules({
      page: rulePage.value,
      per_page: PER_PAGE,
      search: debouncedRuleSearch.value || undefined,
      status: ruleStatus.value ? (ruleStatus.value as AutomationRuleStatus) : undefined,
      trigger: ruleTrigger.value ? (ruleTrigger.value as AutomationTrigger) : undefined,
    })
    rules.value = result.data
    ruleMeta.value = result.meta
  } catch (caught) {
    rulesError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    rulesLoading.value = false
  }
}

function resetRuleFilters(): void {
  ruleSearch.value = ''
  ruleStatus.value = ''
  ruleTrigger.value = ''
  rulePage.value = 1
}

watch([debouncedRuleSearch, ruleStatus, ruleTrigger], () => {
  rulePage.value = 1
  if (tab.value === 'rules') void loadRules()
})

watch(rulePage, () => {
  if (tab.value === 'rules') void loadRules()
})

async function toggleRule(rule: AutomationRule): Promise<void> {
  togglingId.value = rule.id
  const next: AutomationRuleStatus = rule.status === 'active' ? 'paused' : 'active'

  try {
    await updateAutomationRule(rule.id, { status: next })
    toast.success(next === 'active' ? t('automation.activated') : t('automation.paused'))
    await loadRules()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    togglingId.value = null
  }
}

/* ------------------------------------------------------------- library */

const templates = ref<AutomationTemplate[]>([])
const templateMeta = ref<Paginated<AutomationTemplate>['meta'] | null>(null)
const templatesLoading = ref(true)
const templatesError = ref<string | null>(null)
const templatePage = ref(1)
const templateSearch = ref('')
const debouncedTemplateSearch = useDebounce(templateSearch, 300)
const templateCategory = ref('')
const libraryStore = ref('')

const librarySheetOpen = ref(false)
const templateDraft = reactive({ category: '', store: '' })
const activeTemplateFilterCount = computed(
  () => Number(!!templateCategory.value) + Number(!!libraryStore.value),
)

function openLibrarySheet(): void {
  templateDraft.category = templateCategory.value
  templateDraft.store = libraryStore.value
  librarySheetOpen.value = true
}

function applyLibrarySheet(): void {
  templateCategory.value = templateDraft.category
  libraryStore.value = templateDraft.store
  librarySheetOpen.value = false
}

function resetLibrarySheet(): void {
  resetTemplateFilters()
  templateDraft.category = ''
  templateDraft.store = ''
  librarySheetOpen.value = false
}

const installations = ref<AutomationInstallation[]>([])
const installationMeta = ref<Paginated<AutomationInstallation>['meta'] | null>(null)
const installationsLoading = ref(true)
const installationsError = ref<string | null>(null)
const installationPage = ref(1)
const installationBusyId = ref<number | null>(null)

const TEMPLATE_CATEGORIES = [
  'orders',
  'inventory',
  'conversations',
  'recovery',
  'customers',
  'scheduled',
  'general',
] as const

const templateCategoryOptions = computed(() => [
  { value: '', label: t('automation.allCategories') },
  ...TEMPLATE_CATEGORIES.map((category) => ({
    value: category,
    label: t(`automation.category.${category}`),
  })),
])

const libraryScopeOptions = computed(() => [
  { value: '', label: t('automation.scopeTenant') },
  ...stores.value.map((store) => ({ value: String(store.id), label: store.name })),
])

const installationColumns = computed<TableColumn[]>(() => [
  { key: 'template', label: t('automation.template') },
  { key: 'scope', label: t('automation.scope') },
  { key: 'version', label: t('automation.version') },
  { key: 'rule', label: t('automation.rule') },
  { key: 'actions', label: '', align: 'end', width: '280px' },
])

async function loadTemplates(): Promise<void> {
  templatesLoading.value = true
  templatesError.value = null

  try {
    const result = await fetchAutomationTemplates({
      page: templatePage.value,
      per_page: 12,
      search: debouncedTemplateSearch.value || undefined,
      category: templateCategory.value || undefined,
      store_id: libraryStore.value ? Number(libraryStore.value) : undefined,
    })
    templates.value = result.data
    templateMeta.value = result.meta
  } catch (caught) {
    templatesError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    templatesLoading.value = false
  }
}

async function loadInstallations(): Promise<void> {
  installationsLoading.value = true
  installationsError.value = null

  try {
    const result = await fetchAutomationInstallations({
      page: installationPage.value,
      per_page: PER_PAGE,
      status: 'installed',
    })
    installations.value = result.data
    installationMeta.value = result.meta
  } catch (caught) {
    installationsError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    installationsLoading.value = false
  }
}

function resetTemplateFilters(): void {
  templateSearch.value = ''
  templateCategory.value = ''
  libraryStore.value = ''
  templatePage.value = 1
}

watch([debouncedTemplateSearch, templateCategory, libraryStore], () => {
  templatePage.value = 1
  if (tab.value === 'library') void loadTemplates()
})

watch(templatePage, () => {
  if (tab.value === 'library') void loadTemplates()
})

watch(installationPage, () => {
  if (tab.value === 'library') void loadInstallations()
})

function scopeLabel(installation: AutomationInstallation): string {
  return installation.store?.name ?? t('automation.scopeTenant')
}

function hasUpdate(installation: AutomationInstallation): boolean {
  return (
    installation.template !== null &&
    installation.installed_version !== installation.template.current_version
  )
}

function templateInstalled(template: AutomationTemplate): boolean {
  return template.installation !== null && template.installation.status === 'installed'
}

/* ------------------------------------------------------ install / configure */

const installOpen = ref(false)
const installTemplate = ref<AutomationTemplate | null>(null)
const installStore = ref('')
const installValues = ref<Record<string, string | boolean>>({})
const installErrors = ref<Record<string, string>>({})
const installError = ref<string | null>(null)
const installing = ref(false)

const configOpen = ref(false)
const configInstallation = ref<AutomationInstallation | null>(null)
const configValues = ref<Record<string, string | boolean>>({})
const configErrors = ref<Record<string, string>>({})
const configError = ref<string | null>(null)
const configSaving = ref(false)

const installStoreOptions = computed(() => [
  { value: '', label: t('automation.scopeTenant') },
  ...stores.value.map((store) => ({ value: String(store.id), label: store.name })),
])

function blankConfiguration(
  schema: AutomationConfigurationField[],
): Record<string, string | boolean> {
  const values: Record<string, string | boolean> = {}

  for (const field of schema) {
    const fallback = field.default
    values[field.key] =
      field.type === 'boolean'
        ? Boolean(fallback)
        : fallback === null || fallback === undefined
          ? ''
          : String(fallback)
  }

  return values
}

function configText(value: string | boolean | undefined): string {
  return typeof value === 'string' ? value : ''
}

function configBoolean(value: string | boolean | undefined): boolean {
  return value === true
}

function setInstallValue(key: string, value: string | number | boolean): void {
  installValues.value[key] = typeof value === 'boolean' ? value : String(value)
}

function setConfigValueField(key: string, value: string | number | boolean): void {
  configValues.value[key] = typeof value === 'boolean' ? value : String(value)
}

function configurationValues(
  installation: AutomationInstallation,
): Record<string, string | boolean> {
  const schema = installation.template?.configuration_schema ?? []
  const values = blankConfiguration(schema)

  for (const [key, value] of Object.entries(installation.configuration ?? {})) {
    if (typeof value === 'boolean') values[key] = value
    else if (value !== null && value !== undefined) values[key] = String(value)
  }

  return values
}

function openInstall(template: AutomationTemplate): void {
  installTemplate.value = template
  installStore.value = libraryStore.value
  installValues.value = blankConfiguration(template.configuration_schema ?? [])
  installErrors.value = {}
  installError.value = null
  installOpen.value = true
}

function openConfigure(installation: AutomationInstallation): void {
  configInstallation.value = installation
  configValues.value = configurationValues(installation)
  configErrors.value = {}
  configError.value = null
  configOpen.value = true
}

function buildConfiguration(
  schema: AutomationConfigurationField[],
  values: Record<string, string | boolean>,
): Record<string, unknown> | null {
  const payload: Record<string, unknown> = {}
  const errors: Record<string, string> = {}

  for (const field of schema) {
    const raw = values[field.key]

    if (field.type === 'boolean') {
      payload[field.key] = Boolean(raw)
      continue
    }

    const text = typeof raw === 'string' ? raw.trim() : ''

    if (text === '') {
      if (field.required) errors[field.key] = t('validation.required')
      else payload[field.key] = null
      continue
    }

    if (field.type === 'number' || field.type === 'integer') {
      const number = Number(text)
      if (!Number.isFinite(number)) {
        errors[field.key] = t('validation.number')
        continue
      }
      const min = field.min ?? null
      const max = field.max ?? null
      if ((min !== null && number < min) || (max !== null && number > max)) {
        errors[field.key] = t('automation.outOfRange')
        continue
      }
      payload[field.key] = field.type === 'integer' ? Math.trunc(number) : number
      continue
    }

    payload[field.key] = text
  }

  if (Object.keys(errors).length > 0) {
    installErrors.value = { ...installErrors.value, ...errors }
    configErrors.value = { ...configErrors.value, ...errors }
    return null
  }

  return payload
}

async function submitInstall(): Promise<void> {
  const template = installTemplate.value
  if (!template) return

  installErrors.value = {}
  installError.value = null
  const configuration = buildConfiguration(
    template.configuration_schema ?? [],
    installValues.value,
  )
  if (configuration === null) return

  installing.value = true

  try {
    await installAutomationTemplate(template.id, {
      store_id: installStore.value ? Number(installStore.value) : null,
      configuration,
    })
    toast.success(t('automation.installSuccess'))
    installOpen.value = false
    await Promise.all([loadTemplates(), loadInstallations()])
  } catch (caught) {
    if (caught instanceof ApiError && caught.isValidation && caught.fields) {
      const flat: Record<string, string> = {}
      for (const [key, messages] of Object.entries(caught.fields)) {
        const field = key.replace(/^configuration\./, '')
        if (messages[0]) flat[field] = messages[0]
      }
      installErrors.value = flat
      installError.value = t('validation.fixFields')
    } else {
      installError.value = errorMessage(caught, t('error.title'))
    }
  } finally {
    installing.value = false
  }
}

async function saveConfiguration(): Promise<void> {
  const installation = configInstallation.value
  const schema = installation?.template?.configuration_schema ?? []
  if (!installation) return

  configErrors.value = {}
  configError.value = null
  const configuration = buildConfiguration(schema, configValues.value)
  if (configuration === null) return

  configSaving.value = true

  try {
    await updateAutomationInstallation(installation.id, configuration)
    toast.success(t('automation.configurationSaved'))
    configOpen.value = false
    await Promise.all([loadTemplates(), loadInstallations()])
  } catch (caught) {
    if (caught instanceof ApiError && caught.isValidation && caught.fields) {
      const flat: Record<string, string> = {}
      for (const [key, messages] of Object.entries(caught.fields)) {
        const field = key.replace(/^configuration\./, '')
        if (messages[0]) flat[field] = messages[0]
      }
      configErrors.value = flat
      configError.value = t('validation.fixFields')
    } else {
      configError.value = errorMessage(caught, t('error.title'))
    }
  } finally {
    configSaving.value = false
  }
}

/* ------------------------------------------------ enable / disable / update */

async function toggleInstallation(installation: AutomationInstallation): Promise<void> {
  if (!installation.rule) return

  installationBusyId.value = installation.id
  const enabling = installation.rule.status !== 'active'

  try {
    if (enabling) await enableAutomationInstallation(installation.id)
    else await disableAutomationInstallation(installation.id)

    toast.success(enabling ? t('automation.installationEnabled') : t('automation.installationDisabled'))
    await Promise.all([loadTemplates(), loadInstallations()])
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    installationBusyId.value = null
  }
}

const previewOpen = ref(false)
const previewInstallation = ref<AutomationInstallation | null>(null)
const preview = ref<AutomationUpdatePreview | null>(null)
const previewLoading = ref(false)
const previewError = ref<string | null>(null)
const applyingUpdate = ref(false)

async function openPreview(installation: AutomationInstallation): Promise<void> {
  previewInstallation.value = installation
  preview.value = null
  previewError.value = null
  previewOpen.value = true
  previewLoading.value = true

  try {
    preview.value = await fetchAutomationInstallationPreview(installation.id)
  } catch (caught) {
    previewError.value = errorMessage(caught, t('error.title'))
  } finally {
    previewLoading.value = false
  }
}

async function applyPreviewUpdate(force: boolean): Promise<void> {
  const installation = previewInstallation.value
  if (!installation) return

  applyingUpdate.value = true
  previewError.value = null

  try {
    await applyAutomationInstallationUpdate(installation.id, force)
    toast.success(t('automation.updateApplied'))
    previewOpen.value = false
    await Promise.all([loadTemplates(), loadInstallations()])
  } catch (caught) {
    previewError.value = errorMessage(caught, t('error.title'))
  } finally {
    applyingUpdate.value = false
  }
}

/* ------------------------------------------------------- remove installed */

const pendingInstallation = ref<AutomationInstallation | null>(null)
const removingInstallation = ref(false)

async function confirmRemoveInstallation(): Promise<void> {
  const installation = pendingInstallation.value
  if (!installation) return

  removingInstallation.value = true

  try {
    await removeAutomationInstallation(installation.id)
    toast.success(t('automation.installationRemoved'))
    pendingInstallation.value = null
    await Promise.all([loadTemplates(), loadInstallations()])
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    removingInstallation.value = false
  }
}

function templateCategoryLabel(category: string): string {
  return tDynamic('automation.category', category)
}

/* --------------------------------------------------------------- runs */

const runs = ref<AutomationRun[]>([])
const runMeta = ref<Paginated<AutomationRun>['meta'] | null>(null)
const runsLoading = ref(true)
const runsError = ref<string | null>(null)
const runPage = ref(1)
const runStatus = ref('')
const runTrigger = ref('')

const runsSheetOpen = ref(false)
const runDraft = reactive({ status: '', trigger: '' })
const activeRunFilterCount = computed(() => Number(!!runStatus.value) + Number(!!runTrigger.value))

function openRunsSheet(): void {
  runDraft.status = runStatus.value
  runDraft.trigger = runTrigger.value
  runsSheetOpen.value = true
}

function applyRunsSheet(): void {
  runStatus.value = runDraft.status
  runTrigger.value = runDraft.trigger
  runsSheetOpen.value = false
}

function resetRunsSheet(): void {
  resetRunFilters()
  runDraft.status = ''
  runDraft.trigger = ''
  runsSheetOpen.value = false
}

const runColumns = computed<TableColumn[]>(() => [
  { key: 'rule', label: t('automation.rule') },
  { key: 'trigger', label: t('automation.trigger') },
  { key: 'status', label: t('common.status') },
  { key: 'matched', label: t('automation.matched') },
  { key: 'started', label: t('automation.started') },
  { key: 'actions', label: '', align: 'end', width: '72px' },
])

const runStatusOptions = computed(() => [
  { value: '', label: t('automation.allStatuses') },
  { value: 'completed', label: t('automation.runCompleted') },
  { value: 'partial', label: t('automation.runPartial') },
  { value: 'failed', label: t('automation.runFailed') },
  { value: 'skipped', label: t('automation.runSkipped') },
  { value: 'running', label: t('automation.runRunning') },
])

async function loadRuns(): Promise<void> {
  runsLoading.value = true
  runsError.value = null

  try {
    const result = await fetchAutomationRuns({
      page: runPage.value,
      per_page: PER_PAGE,
      status: runStatus.value ? (runStatus.value as AutomationRunStatus) : undefined,
      trigger: runTrigger.value ? (runTrigger.value as AutomationTrigger) : undefined,
    })
    runs.value = result.data
    runMeta.value = result.meta
  } catch (caught) {
    runsError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    runsLoading.value = false
  }
}

function resetRunFilters(): void {
  runStatus.value = ''
  runTrigger.value = ''
  runPage.value = 1
}

watch([runStatus, runTrigger], () => {
  runPage.value = 1
  if (tab.value === 'runs') void loadRuns()
})

watch(runPage, () => {
  if (tab.value === 'runs') void loadRuns()
})

const selectedRun = ref<AutomationRun | null>(null)
const runOpen = ref(false)
const runDetailLoading = ref(false)
const runDetailError = ref<string | null>(null)
const retryingRun = ref(false)

async function openRun(run: AutomationRun): Promise<void> {
  selectedRun.value = run
  runDetailError.value = null
  runOpen.value = true
  runDetailLoading.value = true

  try {
    selectedRun.value = await fetchAutomationRun(run.id)
  } catch (caught) {
    runDetailError.value = errorMessage(caught, t('error.title'))
  } finally {
    runDetailLoading.value = false
  }
}

function canRetryRun(run: AutomationRun): boolean {
  return canManage.value && (run.status === 'partial' || run.status === 'failed')
}

async function retrySelectedRun(): Promise<void> {
  const run = selectedRun.value
  if (!run) return

  retryingRun.value = true

  try {
    selectedRun.value = await retryAutomationRun(run.id)
    toast.success(t('automation.retried'))
    await loadRuns()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    retryingRun.value = false
  }
}

/* --------------------------------------------------------------- tasks */

const tasks = ref<AutomationTask[]>([])
const taskMeta = ref<Paginated<AutomationTask>['meta'] | null>(null)
const tasksLoading = ref(true)
const tasksError = ref<string | null>(null)
const taskPage = ref(1)
const taskStatus = ref('')
const taskMine = ref('')
const taskBusyId = ref<number | null>(null)

const tasksSheetOpen = ref(false)
const taskDraft = reactive({ status: '', mine: '' })
const activeTaskFilterCount = computed(() => Number(!!taskStatus.value) + Number(!!taskMine.value))

function openTasksSheet(): void {
  taskDraft.status = taskStatus.value
  taskDraft.mine = taskMine.value
  tasksSheetOpen.value = true
}

function applyTasksSheet(): void {
  taskStatus.value = taskDraft.status
  taskMine.value = taskDraft.mine
  tasksSheetOpen.value = false
}

function resetTasksSheet(): void {
  resetTaskFilters()
  taskDraft.status = ''
  taskDraft.mine = ''
  tasksSheetOpen.value = false
}

const taskColumns = computed<TableColumn[]>(() => [
  { key: 'task', label: t('automation.task') },
  { key: 'rule', label: t('automation.rule') },
  { key: 'assignee', label: t('automation.assignee') },
  { key: 'priority', label: t('automation.priority') },
  { key: 'status', label: t('common.status') },
  { key: 'due', label: t('automation.due') },
  { key: 'actions', label: '', align: 'end', width: '120px' },
])

const taskStatusOptions = computed(() => [
  { value: '', label: t('automation.allStatuses') },
  { value: 'open', label: t('automation.taskOpen') },
  { value: 'completed', label: t('automation.taskCompleted') },
  { value: 'dismissed', label: t('automation.taskDismissed') },
])

const taskScopeOptions = computed(() => [
  { value: '', label: t('automation.allAssignees') },
  { value: 'mine', label: t('automation.assignedToMe') },
])

async function loadTasks(): Promise<void> {
  tasksLoading.value = true
  tasksError.value = null

  try {
    const result = await fetchAutomationTasks({
      page: taskPage.value,
      per_page: PER_PAGE,
      status: taskStatus.value ? (taskStatus.value as AutomationTaskStatus) : undefined,
      mine: taskMine.value === 'mine' || undefined,
    })
    tasks.value = result.data
    taskMeta.value = result.meta
  } catch (caught) {
    tasksError.value =
      caught instanceof ApiError && caught.isNetworkError
        ? t('auth.networkError')
        : errorMessage(caught, t('error.title'))
  } finally {
    tasksLoading.value = false
  }
}

function resetTaskFilters(): void {
  taskStatus.value = ''
  taskMine.value = ''
  taskPage.value = 1
}

watch([taskStatus, taskMine], () => {
  taskPage.value = 1
  if (tab.value === 'tasks') void loadTasks()
})

watch(taskPage, () => {
  if (tab.value === 'tasks') void loadTasks()
})

async function setTaskStatus(task: AutomationTask, status: AutomationTaskStatus): Promise<void> {
  taskBusyId.value = task.id

  try {
    await updateAutomationTask(task.id, status)
    toast.success(
      status === 'completed' ? t('automation.taskCompletedToast') : t('automation.taskDismissedToast'),
    )
    await loadTasks()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    taskBusyId.value = null
  }
}

watch(tab, (next) => {
  if (next === 'rules') void loadRules()
  if (next === 'library') {
    void loadTemplates()
    void loadInstallations()
  }
  if (next === 'runs') void loadRuns()
  if (next === 'tasks') void loadTasks()
})

/* --------------------------------------------------------------- editor */

interface FormCondition {
  field: string
  operator: string
  value: string
}

interface FormAction {
  type: AutomationActionType
  message: string
  subject: string
  body: string
  title: string
  description: string
  priority: AutomationTaskPriority
  assigned_to: string
  due_in_days: string
  action_type: string
  summary: string
  payload: string
}

interface RuleForm {
  name: string
  description: string
  status: AutomationRuleStatus
  trigger: AutomationTrigger
  store_id: string
  cooldown_seconds: string
  conditions: FormCondition[]
  actions: FormAction[]
}

const formOpen = ref(false)
const editingId = ref<number | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string>>({})

function blankCondition(): FormCondition {
  const trigger = triggerDefinition(form.trigger)
  return {
    field: trigger?.fields[0]?.key ?? '',
    operator: 'equals',
    value: '',
  }
}

function blankAction(type: AutomationActionType = 'notify_team'): FormAction {
  return {
    type,
    message: '',
    subject: '',
    body: '',
    title: '',
    description: '',
    priority: 'normal',
    assigned_to: '',
    due_in_days: '',
    action_type: meta.value?.ai_action_types[0]?.action_type ?? '',
    summary: '',
    payload: '{}',
  }
}

function blankForm(): RuleForm {
  return {
    name: '',
    description: '',
    status: 'paused',
    trigger: (triggerDefinitions.value[0]?.key ?? 'order.created') as AutomationTrigger,
    store_id: '',
    cooldown_seconds: '0',
    conditions: [],
    actions: [blankAction()],
  }
}

const form = reactive<RuleForm>(blankForm())

const currentTrigger = computed(() => triggerDefinition(form.trigger))
const operatorDefinitions = computed(() => meta.value?.operators ?? [])

const fieldOptions = computed(() =>
  (currentTrigger.value?.fields ?? []).map((field) => ({ value: field.key, label: field.label })),
)

const operatorOptions = computed(() =>
  operatorDefinitions.value.map((operator) => ({ value: operator.value, label: operator.label })),
)

const actionDefinitions = computed(() => meta.value?.actions ?? [])
const actionTypeOptions = computed(() =>
  actionDefinitions.value
    .filter((action) => action.available !== false)
    .map((action) => ({ value: action.key, label: action.label })),
)

const aiActionTypeOptions = computed(() =>
  (meta.value?.ai_action_types ?? []).map((action) => ({
    value: action.action_type,
    label: `${action.action_type} · ${action.classification_label}`,
  })),
)

const priorityOptions = computed(() =>
  (meta.value?.task_priorities ?? ['low', 'normal', 'high', 'urgent']).map((priority) => ({
    value: priority,
    label: priorityLabel(priority),
  })),
)

function priorityLabel(priority: AutomationTaskPriority): string {
  switch (priority) {
    case 'low':
      return t('automation.priorityLow')
    case 'high':
      return t('automation.priorityHigh')
    case 'urgent':
      return t('automation.priorityUrgent')
    default:
      return t('automation.priorityNormal')
  }
}

function operatorDefinition(value: string) {
  return operatorDefinitions.value.find((operator) => operator.value === value)
}

function fieldDefinition(field: string) {
  return currentTrigger.value?.fields.find((candidate) => candidate.key === field)
}

function conditionValueOptions(condition: FormCondition) {
  return (fieldDefinition(condition.field)?.options ?? []).map((option) => ({
    value: option.value,
    label: option.label,
  }))
}

function actionDefinition(type: AutomationActionType) {
  return actionDefinitions.value.find((action) => action.key === type)
}

function resetForm(): void {
  Object.assign(form, blankForm())
  fieldErrors.value = {}
  formError.value = null
}

function openCreate(): void {
  editingId.value = null
  resetForm()
  formOpen.value = true
}

function openEdit(rule: AutomationRule): void {
  editingId.value = rule.id
  fieldErrors.value = {}
  formError.value = null

  Object.assign(form, {
    name: rule.name,
    description: rule.description ?? '',
    status: rule.status,
    trigger: rule.trigger,
    store_id: rule.store_id === null ? '' : String(rule.store_id),
    cooldown_seconds: String(rule.cooldown_seconds),
    conditions: (rule.conditions ?? []).map((condition) => ({
      field: condition.field,
      operator: condition.operator,
      value: Array.isArray(condition.value)
        ? condition.value.join(', ')
        : condition.value === null || condition.value === undefined
          ? ''
          : String(condition.value),
    })),
    actions: (rule.actions ?? []).map((action) => formActionFromApi(action)),
  })

  formOpen.value = true
}

function formActionFromApi(action: AutomationAction): FormAction {
  const config: AutomationActionConfig = action.config ?? {}

  return {
    type: action.type,
    message: typeof config.message === 'string' ? config.message : '',
    subject: typeof config.subject === 'string' ? config.subject : '',
    body: typeof config.body === 'string' ? config.body : '',
    title: typeof config.title === 'string' ? config.title : '',
    description: typeof config.description === 'string' ? config.description : '',
    priority: (config.priority ?? 'normal') as AutomationTaskPriority,
    assigned_to: config.assigned_to === null || config.assigned_to === undefined ? '' : String(config.assigned_to),
    due_in_days: config.due_in_days === null || config.due_in_days === undefined ? '' : String(config.due_in_days),
    action_type: typeof config.action_type === 'string' ? config.action_type : aiActionTypeOptions.value[0]?.value ?? '',
    summary: typeof config.summary === 'string' ? config.summary : '',
    payload: JSON.stringify(config.payload ?? {}, null, 2),
  }
}

function onTriggerChange(): void {
  form.conditions = []
}

function addCondition(): void {
  form.conditions.push(blankCondition())
}

function removeCondition(index: number): void {
  form.conditions.splice(index, 1)
}

function addAction(): void {
  form.actions.push(blankAction(actionTypeOptions.value[0]?.value as AutomationActionType | undefined))
}

function removeAction(index: number): void {
  form.actions.splice(index, 1)
}

function onActionTypeChange(action: FormAction): void {
  const defaults = blankAction(action.type)
  action.message = defaults.message
  action.subject = defaults.subject
  action.body = defaults.body
  action.title = defaults.title
  action.description = defaults.description
  action.priority = defaults.priority
  action.assigned_to = defaults.assigned_to
  action.due_in_days = defaults.due_in_days
  action.action_type = defaults.action_type
  action.summary = defaults.summary
  action.payload = defaults.payload
}

function actionError(index: number, field: string): string | undefined {
  return fieldErrors.value[`actions.${index}.config.${field}`]
}

function conditionError(index: number, field: string): string | undefined {
  return fieldErrors.value[`conditions.${index}.${field}`]
}

function parsePayload(action: FormAction): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(action.payload || '{}')
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return null
    return parsed as Record<string, unknown>
  } catch {
    return null
  }
}

function conditionPayload(condition: FormCondition): AutomationCondition {
  const definition = operatorDefinition(condition.operator)
  const field = fieldDefinition(condition.field)

  if (!definition?.needs_value) {
    return { field: condition.field, operator: condition.operator }
  }

  const values = condition.value
    .split(',')
    .map((value) => value.trim())
    .filter((value) => value !== '')

  const convert = (value: string): string | number => {
    if (field?.type === 'number' && value !== '' && Number.isFinite(Number(value))) {
      return Number(value)
    }
    return value
  }

  return {
    field: condition.field,
    operator: condition.operator,
    value: definition.multiple ? values.map(convert) : convert(values[0] ?? ''),
  }
}

function actionPayload(action: FormAction): AutomationAction {
  switch (action.type) {
    case 'create_task':
      return {
        type: action.type,
        config: {
          title: action.title.trim(),
          description: action.description.trim() || null,
          priority: action.priority,
          assigned_to: action.assigned_to ? Number(action.assigned_to) : null,
          due_in_days: action.due_in_days ? Number(action.due_in_days) : null,
        },
      }
    case 'propose_ai_action':
      return {
        type: action.type,
        config: {
          action_type: action.action_type,
          summary: action.summary.trim() || null,
          payload: parsePayload(action) ?? {},
        },
      }
    case 'send_customer_email':
      return {
        type: action.type,
        config: {
          subject: action.subject.trim(),
          body: action.body.trim(),
        },
      }
    default:
      return {
        type: action.type,
        config: { message: action.message.trim() },
      }
  }
}

function validate(): boolean {
  fieldErrors.value = {}
  const errors: Record<string, string> = {}

  if (form.name.trim() === '') errors.name = t('validation.required')

  if (form.conditions.length > 20) errors.conditions = t('automation.tooManyConditions')

  form.conditions.forEach((condition, index) => {
    if (!condition.field) errors[`conditions.${index}.field`] = t('validation.required')
    if (!condition.operator) errors[`conditions.${index}.operator`] = t('validation.required')

    const operator = operatorDefinition(condition.operator)
    if (operator?.needs_value && condition.value.trim() === '') {
      errors[`conditions.${index}.value`] = t('automation.conditionNeedsValue')
    }
  })

  if (form.actions.length === 0) errors.actions = t('automation.needsAction')

  form.actions.forEach((action, index) => {
    if (action.type === 'notify_team' && action.message.trim() === '') {
      errors[`actions.${index}.config.message`] = t('validation.required')
    }

    if (action.type === 'create_task') {
      if (action.title.trim() === '') errors[`actions.${index}.config.title`] = t('validation.required')
      if (action.assigned_to && !Number.isFinite(Number(action.assigned_to))) {
        errors[`actions.${index}.config.assigned_to`] = t('validation.number')
      }
      if (action.due_in_days) {
        const days = Number(action.due_in_days)
        if (!Number.isInteger(days) || days < 1 || days > 365) {
          errors[`actions.${index}.config.due_in_days`] = t('automation.dueRange')
        }
      }
    }

    if (action.type === 'propose_ai_action') {
      if (!action.action_type) errors[`actions.${index}.config.action_type`] = t('validation.required')
      if (parsePayload(action) === null) {
        errors[`actions.${index}.config.payload`] = t('automation.invalidJson')
      }
    }

    if (action.type === 'send_customer_email') {
      if (action.subject.trim() === '') errors[`actions.${index}.config.subject`] = t('validation.required')
      if (action.body.trim() === '') errors[`actions.${index}.config.body`] = t('validation.required')
    }
  })

  fieldErrors.value = errors
  return Object.keys(errors).length === 0
}

async function save(): Promise<void> {
  if (!validate()) {
    formError.value = t('validation.fixFields')
    return
  }

  saving.value = true
  formError.value = null

  const payload = {
    name: form.name.trim(),
    description: form.description.trim() || null,
    status: form.status,
    trigger: form.trigger,
    store_id: form.store_id ? Number(form.store_id) : null,
    cooldown_seconds: Math.max(0, Number.parseInt(form.cooldown_seconds, 10) || 0),
    conditions: form.conditions.map(conditionPayload),
    actions: form.actions.map(actionPayload),
  }

  try {
    if (editingId.value === null) {
      await createAutomationRule(payload)
      toast.success(t('automation.created'))
    } else {
      await updateAutomationRule(editingId.value, payload)
      toast.success(t('automation.updated'))
    }

    formOpen.value = false
    await loadRules()
  } catch (caught) {
    if (caught instanceof ApiError && caught.isValidation && caught.fields) {
      const flat: Record<string, string> = {}
      for (const [key, messages] of Object.entries(caught.fields)) {
        if (messages[0]) flat[key] = messages[0]
      }
      fieldErrors.value = flat
      formError.value = t('validation.fixFields')
    } else {
      formError.value = errorMessage(caught, t('error.title'))
    }
  } finally {
    saving.value = false
  }
}

/* --------------------------------------------------------------- delete */

const pendingDelete = ref<AutomationRule | null>(null)
const translationTarget = ref<AutomationRule | null>(null)
const translationOpen = ref(false)

function openTranslations(rule: AutomationRule): void {
  translationTarget.value = rule
  translationOpen.value = true
}
const deleting = ref(false)

async function confirmDelete(): Promise<void> {
  const rule = pendingDelete.value
  if (!rule) return

  deleting.value = true
  try {
    await deleteAutomationRule(rule.id)
    toast.success(t('automation.deleted'))
    pendingDelete.value = null
    await loadRules()
  } catch (caught) {
    toast.error(errorMessage(caught, t('error.title')))
  } finally {
    deleting.value = false
  }
}

/* --------------------------------------------------------------- labels */

function ruleStatusTone(status: AutomationRuleStatus): BadgeTone {
  return status === 'active' ? 'success' : 'neutral'
}

function runStatusTone(status: AutomationRunStatus): BadgeTone {
  switch (status) {
    case 'completed':
      return 'success'
    case 'partial':
      return 'warning'
    case 'failed':
      return 'danger'
    case 'running':
      return 'info'
    default:
      return 'neutral'
  }
}

function logLevelTone(level: AutomationRunLogLevel): BadgeTone {
  switch (level) {
    case 'error':
      return 'danger'
    case 'warning':
      return 'warning'
    case 'info':
      return 'info'
    default:
      return 'neutral'
  }
}

function taskStatusTone(status: AutomationTaskStatus): BadgeTone {
  switch (status) {
    case 'completed':
      return 'success'
    case 'open':
      return 'warning'
    default:
      return 'neutral'
  }
}

function matchedLabel(run: AutomationRun): string {
  if (run.matched) return t('automation.matched')
  if (run.status === 'skipped') return t('automation.notMatched')
  return '—'
}

onMounted(() => {
  void loadMeta()
  void loadRules()
})
</script>

<template>
  <div class="space-y-5">
    <PageHeader :title="t('automation.title')" :description="t('automation.subtitle')">
      <template v-if="canManage" #actions>
        <ContextualHelpLink topic="automations" class="hidden sm:inline-flex" />
        <ContextualHelpLink topic="automations" compact class="sm:hidden" />
        <BaseButton
          :icon="Plus"
          class="min-w-0 flex-1 sm:w-auto sm:flex-none"
          size="lg"
          :disabled="metaLoading || !meta"
          @click="openCreate"
        >
          {{ t('automation.newRule') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseTabs v-model="tab" :tabs="tabs" />

    <!-- ------------------------------------------------------------ rules -->
    <template v-if="tab === 'rules'">
      <!-- Mobile: one full-width search, one filter button with an active
           count, and refresh. The sheet holds the selects. -->
      <div class="md:hidden">
        <BaseInput
          v-model="ruleSearch"
          type="search"
          class="w-full"
          :label="t('action.search')"
          :placeholder="t('automation.searchRules')"
        />
        <div class="mt-2 flex items-center gap-2">
          <BaseButton variant="secondary" :icon="Filter" class="min-h-11 flex-1" @click="openRulesSheet">
            {{ t('action.filters') }}
            <span
              v-if="activeRuleFilterCount"
              class="grid min-w-5 place-items-center rounded-full bg-brand-soft px-1 text-[11px] font-semibold text-brand-ink"
            >
              {{ activeRuleFilterCount }}
            </span>
          </BaseButton>
          <BaseButton
            variant="secondary"
            :icon="RefreshCw"
            class="min-h-11"
            :loading="rulesLoading"
            :aria-label="t('action.refresh')"
            @click="loadRules"
          />
        </div>
      </div>

      <div class="hidden flex-wrap items-end gap-3 md:flex">
        <BaseInput
          v-model="ruleSearch"
          type="search"
          class="w-full sm:w-72"
          :label="t('action.search')"
          :placeholder="t('automation.searchRules')"
        />

        <BaseSelect
          v-model="ruleStatus"
          class="w-44"
          :label="t('common.status')"
          :options="ruleStatusOptions"
        />

        <BaseSelect
          v-model="ruleTrigger"
          class="w-56"
          :label="t('automation.trigger')"
          :options="triggerOptions"
        />

        <BaseButton
          v-if="ruleSearch || ruleStatus || ruleTrigger"
          variant="ghost"
          @click="resetRuleFilters"
        >
          {{ t('action.clearAll') }}
        </BaseButton>

        <BaseButton variant="secondary" :icon="RefreshCw" :loading="rulesLoading" @click="loadRules">
          {{ t('action.refresh') }}
        </BaseButton>
      </div>

      <FiltersBottomSheet
        v-model:open="rulesSheetOpen"
        :active-count="activeRuleFilterCount"
        @apply="applyRulesSheet"
        @reset="resetRulesSheet"
      >
        <BaseSelect
          v-model="ruleDraft.status"
          class="w-full"
          :label="t('common.status')"
          :options="ruleStatusOptions"
        />
        <BaseSelect
          v-model="ruleDraft.trigger"
          class="w-full"
          :label="t('automation.trigger')"
          :options="triggerOptions"
        />
      </FiltersBottomSheet>

      <BaseAlert v-if="rulesError" tone="danger">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ rulesError }}</span>
          <BaseButton size="sm" variant="secondary" @click="loadRules">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <ResponsiveTable :columns="ruleColumns" :loading="rulesLoading" :rows="rules">
        <template #card="{ row }">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-ink">{{ row.name }}</p>
              <p v-if="row.description" class="mt-1 line-clamp-2 text-small text-muted">
                {{ row.description }}
              </p>
            </div>
            <BaseBadge :tone="ruleStatusTone(row.status)" dot>{{ row.status_label }}</BaseBadge>
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
            <div>
              <dt class="text-caption text-muted">{{ t('automation.trigger') }}</dt>
              <dd class="text-ink">{{ row.trigger_label }}</dd>
            </div>
            <div>
              <dt class="text-caption text-muted">{{ t('common.store') }}</dt>
              <dd class="text-ink">{{ row.store?.name ?? t('automation.allStores') }}</dd>
            </div>
            <div class="col-span-2">
              <dt class="text-caption text-muted">{{ t('automation.lastRun') }}</dt>
              <dd class="text-ink">
                {{ row.last_triggered_at ? formatRelative(row.last_triggered_at) : t('automation.neverRun') }}
                · {{ t('automation.runCount', { count: row.run_count }) }}
              </dd>
            </div>
          </dl>
          <div class="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
            <BaseButton
              v-if="canManage"
              size="lg"
              variant="secondary"
              :icon="row.status === 'active' ? Clock : Play"
              :loading="togglingId === row.id"
              :aria-label="row.status === 'active' ? t('automation.pause') : t('automation.activate')"
              @click="toggleRule(row as AutomationRule)"
            >
              {{ row.status === 'active' ? t('automation.pause') : t('automation.activate') }}
            </BaseButton>
            <BaseButton
              v-if="auth.can('translations.generate')"
              size="lg"
              variant="secondary"
              :icon="Globe"
              :aria-label="t('translation.open')"
              @click="openTranslations(row as AutomationRule)"
            />
            <BaseButton
              v-if="canManage"
              size="lg"
              variant="secondary"
              :icon="Pencil"
              :aria-label="t('action.edit')"
              @click="openEdit(row as AutomationRule)"
            />
            <BaseButton
              v-if="canManage"
              size="lg"
              variant="secondary"
              :icon="Trash2"
              :aria-label="t('action.delete')"
              @click="pendingDelete = row as AutomationRule"
            />
          </div>
        </template>

        <tr v-for="rule in rules" :key="rule.id">
            <td class="px-4 py-3">
              <p class="font-medium text-ink">{{ rule.name }}</p>
              <p v-if="rule.description" class="mt-0.5 line-clamp-1 text-caption text-subtle">
                {{ rule.description }}
              </p>
            </td>

            <td class="px-4 py-3 text-muted">{{ rule.trigger_label }}</td>

            <td class="px-4 py-3 text-muted">
              {{ rule.store?.name ?? t('automation.allStores') }}
            </td>

            <td class="px-4 py-3">
              <BaseBadge :tone="ruleStatusTone(rule.status)" dot>{{ rule.status_label }}</BaseBadge>
            </td>

            <td class="px-4 py-3">
              <p class="text-ink">
                {{ rule.last_triggered_at ? formatRelative(rule.last_triggered_at) : t('automation.neverRun') }}
              </p>
              <p class="mt-0.5 text-caption text-subtle">
                {{ t('automation.runCount', { count: rule.run_count }) }}
              </p>
            </td>

            <td class="px-4 py-3">
              <div class="flex justify-end gap-1">
                <BaseButton
                  v-if="canManage"
                  size="sm"
                  variant="ghost"
                  :icon="rule.status === 'active' ? Clock : Play"
                  :loading="togglingId === rule.id"
                  :aria-label="rule.status === 'active' ? t('automation.pause') : t('automation.activate')"
                  @click="toggleRule(rule)"
                />

                <BaseButton
                  v-if="auth.can('translations.generate')"
                  size="sm"
                  variant="ghost"
                  :icon="Globe"
                  :aria-label="t('translation.open')"
                  @click="openTranslations(rule)"
                />

                <BaseButton
                  v-if="canManage"
                  size="sm"
                  variant="ghost"
                  :icon="Pencil"
                  :aria-label="t('action.edit')"
                  @click="openEdit(rule)"
                />

                <BaseButton
                  v-if="canManage"
                  size="sm"
                  variant="ghost"
                  :icon="Trash2"
                  :aria-label="t('action.delete')"
                  @click="pendingDelete = rule"
                />
              </div>
            </td>
          </tr>

          <template #empty>
            <BaseEmptyState
              v-if="rules.length === 0 && (ruleSearch || ruleStatus || ruleTrigger)"
              :icon="Activity"
              :title="t('automation.emptyRulesSearchTitle')"
              :description="t('automation.emptyRulesSearchBody')"
            >
              <template #action>
                <BaseButton variant="secondary" @click="resetRuleFilters">
                  {{ t('action.clearAll') }}
                </BaseButton>
              </template>
            </BaseEmptyState>

            <BaseEmptyState
              v-else-if="rules.length === 0"
              :icon="Activity"
              :title="t('automation.emptyRulesTitle')"
              :description="t('automation.emptyRulesBody')"
            >
              <template v-if="canManage" #action>
                <BaseButton :icon="Plus" :disabled="metaLoading || !meta" @click="openCreate">
                  {{ t('automation.newRule') }}
                </BaseButton>
              </template>
            </BaseEmptyState>
          </template>

          <template #footer>
            <BasePagination v-if="ruleMeta" :meta="ruleMeta" :disabled="rulesLoading" @change="rulePage = $event" />
          </template>
      </ResponsiveTable>
    </template>

    <!-- ---------------------------------------------------------- library -->
    <template v-if="tab === 'library'">
      <div class="md:hidden">
        <BaseInput
          v-model="templateSearch"
          type="search"
          class="w-full"
          :label="t('action.search')"
          :placeholder="t('automation.searchTemplates')"
        />
        <div class="mt-2 flex items-center gap-2">
          <BaseButton variant="secondary" :icon="Filter" class="min-h-11 flex-1" @click="openLibrarySheet">
            {{ t('action.filters') }}
            <span
              v-if="activeTemplateFilterCount"
              class="grid min-w-5 place-items-center rounded-full bg-brand-soft px-1 text-[11px] font-semibold text-brand-ink"
            >
              {{ activeTemplateFilterCount }}
            </span>
          </BaseButton>
          <BaseButton
            variant="secondary"
            :icon="RefreshCw"
            class="min-h-11"
            :loading="templatesLoading || installationsLoading"
            :aria-label="t('action.refresh')"
            @click="loadTemplates(); loadInstallations()"
          />
        </div>
      </div>

      <div class="hidden flex-wrap items-end gap-3 md:flex">
        <BaseInput
          v-model="templateSearch"
          type="search"
          class="w-full sm:w-72"
          :label="t('action.search')"
          :placeholder="t('automation.searchTemplates')"
        />

        <BaseSelect
          v-model="templateCategory"
          class="w-52"
          :label="t('automation.categoryLabel')"
          :options="templateCategoryOptions"
        />

        <BaseSelect
          v-model="libraryStore"
          class="w-56"
          :label="t('automation.scope')"
          :options="libraryScopeOptions"
          :hint="t('automation.scopeHint')"
        />

        <BaseButton
          v-if="templateSearch || templateCategory || libraryStore"
          variant="ghost"
          @click="resetTemplateFilters"
        >
          {{ t('action.clearAll') }}
        </BaseButton>

        <BaseButton
          variant="secondary"
          :icon="RefreshCw"
          :loading="templatesLoading || installationsLoading"
          @click="loadTemplates(); loadInstallations()"
        >
          {{ t('action.refresh') }}
        </BaseButton>
      </div>

      <FiltersBottomSheet
        v-model:open="librarySheetOpen"
        :active-count="activeTemplateFilterCount"
        @apply="applyLibrarySheet"
        @reset="resetLibrarySheet"
      >
        <BaseSelect
          v-model="templateDraft.category"
          class="w-full"
          :label="t('automation.categoryLabel')"
          :options="templateCategoryOptions"
        />
        <BaseSelect
          v-model="templateDraft.store"
          class="w-full"
          :label="t('automation.scope')"
          :options="libraryScopeOptions"
        />
      </FiltersBottomSheet>

      <BaseAlert v-if="templatesError" tone="danger">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ templatesError }}</span>
          <BaseButton size="sm" variant="secondary" @click="loadTemplates">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <div v-if="templatesLoading" class="surface px-6 py-10 text-center text-small text-muted">
        {{ t('action.loading') }}
      </div>

      <BaseEmptyState
        v-else-if="templates.length === 0"
        :icon="Layers"
        :title="t('automation.emptyTemplatesTitle')"
        :description="t('automation.emptyTemplatesBody')"
      >
        <template v-if="templateSearch || templateCategory || libraryStore" #action>
          <BaseButton variant="secondary" @click="resetTemplateFilters">
            {{ t('action.clearAll') }}
          </BaseButton>
        </template>
      </BaseEmptyState>

      <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article
          v-for="template in templates"
          :key="template.id"
          class="surface flex flex-col p-5"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="text-h4 font-semibold text-ink">{{ template.name }}</h3>
              <p class="mt-1 text-caption text-subtle">
                {{ templateCategoryLabel(template.category) }} · {{ template.trigger_label }}
              </p>
            </div>
            <BaseBadge tone="neutral">{{ t('automation.version') }} {{ template.current_version }}</BaseBadge>
          </div>

          <p class="mt-3 flex-1 text-small text-muted">{{ template.description }}</p>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <BaseBadge v-if="templateInstalled(template)" tone="success" dot>
              {{ t('automation.installed') }}
            </BaseBadge>
            <BaseBadge v-if="template.installation?.update_available" tone="warning" dot>
              {{ t('automation.updateAvailable') }}
            </BaseBadge>

            <span v-if="template.actions.length > 0" class="text-caption text-subtle">
              {{ t('automation.actionCount', { count: template.actions.length }) }}
            </span>
          </div>

          <div class="mt-4 flex justify-end border-t border-line pt-4">
            <BaseButton
              v-if="!templateInstalled(template)"
              size="sm"
              :icon="Plus"
              :disabled="!canManage"
              @click="openInstall(template)"
            >
              {{ t('automation.install') }}
            </BaseButton>
            <span v-else class="text-caption text-subtle">{{ t('automation.manageBelow') }}</span>
          </div>
        </article>
      </div>

      <BasePagination
        v-if="templateMeta && templateMeta.last_page > 1"
        :meta="templateMeta"
        :disabled="templatesLoading"
        @change="templatePage = $event"
      />

      <section class="space-y-3 pt-4">
        <div class="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 class="text-h3 font-semibold text-ink">{{ t('automation.installedTemplates') }}</h2>
            <p class="mt-1 text-small text-muted">{{ t('automation.installedTemplatesHint') }}</p>
          </div>
        </div>

        <BaseAlert v-if="installationsError" tone="danger">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span>{{ installationsError }}</span>
            <BaseButton size="sm" variant="secondary" @click="loadInstallations">
              {{ t('action.retry') }}
            </BaseButton>
          </div>
        </BaseAlert>

        <ResponsiveTable
          :columns="installationColumns"
          :loading="installationsLoading"
          :rows="installations"
        >
          <template #card="{ row }">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-ink">{{ row.template?.name ?? '—' }}</p>
                <p class="mt-0.5 text-caption text-muted">
                  {{ row.template ? templateCategoryLabel(row.template.category) : '' }}
                </p>
              </div>
              <BaseBadge
                v-if="row.rule"
                :tone="row.rule.status === 'active' ? 'success' : 'neutral'"
                dot
              >
                {{ row.rule.status_label }}
              </BaseBadge>
            </div>
            <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
              <div>
                <dt class="text-caption text-muted">{{ t('automation.scope') }}</dt>
                <dd class="truncate text-ink">{{ scopeLabel(row as AutomationInstallation) }}</dd>
              </div>
              <div>
                <dt class="text-caption text-muted">{{ t('automation.version') }}</dt>
                <dd class="text-ink">{{ row.installed_version }}</dd>
              </div>
            </dl>
            <BaseBadge v-if="hasUpdate(row as AutomationInstallation)" tone="warning" class="mt-2">
              {{ t('automation.latestVersion', { version: row.template?.current_version ?? '' }) }}
            </BaseBadge>
            <div class="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
              <BaseButton
                size="lg"
                variant="secondary"
                class="min-h-11"
                :icon="Pencil"
                :disabled="!canManage"
                @click="openConfigure(row as AutomationInstallation)"
              >
                {{ t('automation.configure') }}
              </BaseButton>
              <BaseButton
                v-if="hasUpdate(row as AutomationInstallation)"
                size="lg"
                variant="secondary"
                class="min-h-11"
                :icon="RefreshCw"
                :disabled="!canManage"
                @click="openPreview(row as AutomationInstallation)"
              >
                {{ t('automation.update') }}
              </BaseButton>
              <BaseButton
                size="lg"
                variant="secondary"
                class="min-h-11"
                :icon="row.rule?.status === 'active' ? Pause : Play"
                :loading="installationBusyId === row.id"
                :disabled="!canManage || !row.rule"
                @click="toggleInstallation(row as AutomationInstallation)"
              >
                {{ row.rule?.status === 'active' ? t('automation.disable') : t('automation.enable') }}
              </BaseButton>
              <BaseButton
                size="lg"
                variant="ghost"
                class="min-h-11"
                :icon="Trash2"
                :disabled="!canManage"
                @click="pendingInstallation = row as AutomationInstallation"
              >
                {{ t('automation.remove') }}
              </BaseButton>
            </div>
          </template>

            <tr v-for="installation in installations" :key="installation.id">
              <td class="px-4 py-3">
                <p class="font-medium text-ink">{{ installation.template?.name ?? '—' }}</p>
                <p class="mt-0.5 text-caption text-subtle">
                  {{ installation.template ? templateCategoryLabel(installation.template.category) : '' }}
                </p>
              </td>

              <td class="px-4 py-3 text-muted">{{ scopeLabel(installation) }}</td>

              <td class="px-4 py-3">
                <p class="font-mono text-caption text-ink">{{ installation.installed_version }}</p>
                <BaseBadge
                  v-if="hasUpdate(installation)"
                  tone="warning"
                  class="mt-1"
                >
                  {{ t('automation.latestVersion', { version: installation.template?.current_version ?? '' }) }}
                </BaseBadge>
              </td>

              <td class="px-4 py-3">
                <BaseBadge
                  v-if="installation.rule"
                  :tone="installation.rule.status === 'active' ? 'success' : 'neutral'"
                  dot
                >
                  {{ installation.rule.status_label }}
                </BaseBadge>
                <p v-if="installation.template_customized" class="mt-1 text-caption text-warning">
                  {{ t('automation.customized') }}
                </p>
              </td>

              <td class="px-4 py-3">
                <div class="flex flex-wrap justify-end gap-1">
                  <BaseButton
                    size="sm"
                    variant="ghost"
                    :icon="Pencil"
                    :aria-label="t('automation.configure')"
                    :disabled="!canManage"
                    @click="openConfigure(installation)"
                  >
                    {{ t('automation.configure') }}
                  </BaseButton>

                  <BaseButton
                    v-if="hasUpdate(installation)"
                    size="sm"
                    variant="secondary"
                    :icon="RefreshCw"
                    :disabled="!canManage"
                    @click="openPreview(installation)"
                  >
                    {{ t('automation.update') }}
                  </BaseButton>

                  <BaseButton
                    size="sm"
                    variant="secondary"
                    :icon="installation.rule?.status === 'active' ? Pause : Play"
                    :loading="installationBusyId === installation.id"
                    :disabled="!canManage || !installation.rule"
                    @click="toggleInstallation(installation)"
                  >
                    {{ installation.rule?.status === 'active' ? t('automation.disable') : t('automation.enable') }}
                  </BaseButton>

                  <BaseButton
                    size="sm"
                    variant="ghost"
                    :icon="Trash2"
                    :aria-label="t('automation.remove')"
                    :disabled="!canManage"
                    @click="pendingInstallation = installation"
                  >
                    {{ t('automation.remove') }}
                  </BaseButton>
                </div>
              </td>
            </tr>

            <template #empty>
              <BaseEmptyState
                :icon="Layers"
                :title="t('automation.emptyInstallationsTitle')"
                :description="t('automation.emptyInstallationsBody')"
              />
            </template>

            <template #footer>
              <BasePagination
                v-if="installationMeta"
                :meta="installationMeta"
                :disabled="installationsLoading"
                @change="installationPage = $event"
              />
            </template>
        </ResponsiveTable>
      </section>
    </template>

    <!-- ------------------------------------------------------------- runs -->
    <template v-if="tab === 'runs'">
      <div class="flex flex-wrap items-end gap-3 md:hidden">
        <BaseButton variant="secondary" :icon="Filter" class="min-h-11 flex-1" @click="openRunsSheet">
          {{ t('action.filters') }}
          <span
            v-if="activeRunFilterCount"
            class="grid min-w-5 place-items-center rounded-full bg-brand-soft px-1 text-[11px] font-semibold text-brand-ink"
          >
            {{ activeRunFilterCount }}
          </span>
        </BaseButton>
        <BaseButton
          variant="secondary"
          :icon="RefreshCw"
          class="min-h-11"
          :loading="runsLoading"
          :aria-label="t('action.refresh')"
          @click="loadRuns"
        />
      </div>

      <div class="hidden flex-wrap items-end gap-3 md:flex">
        <BaseSelect
          v-model="runStatus"
          class="w-48"
          :label="t('common.status')"
          :options="runStatusOptions"
        />

        <BaseSelect
          v-model="runTrigger"
          class="w-56"
          :label="t('automation.trigger')"
          :options="triggerOptions"
        />

        <BaseButton
          v-if="runStatus || runTrigger"
          variant="ghost"
          @click="resetRunFilters"
        >
          {{ t('action.clearAll') }}
        </BaseButton>

        <BaseButton variant="secondary" :icon="RefreshCw" :loading="runsLoading" @click="loadRuns">
          {{ t('action.refresh') }}
        </BaseButton>
      </div>

      <FiltersBottomSheet
        v-model:open="runsSheetOpen"
        :active-count="activeRunFilterCount"
        @apply="applyRunsSheet"
        @reset="resetRunsSheet"
      >
        <BaseSelect
          v-model="runDraft.status"
          class="w-full"
          :label="t('common.status')"
          :options="runStatusOptions"
        />
        <BaseSelect
          v-model="runDraft.trigger"
          class="w-full"
          :label="t('automation.trigger')"
          :options="triggerOptions"
        />
      </FiltersBottomSheet>

      <BaseAlert v-if="runsError" tone="danger">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ runsError }}</span>
          <BaseButton size="sm" variant="secondary" @click="loadRuns">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <ResponsiveTable :columns="runColumns" :loading="runsLoading" :rows="runs">
        <template #card="{ row }">
          <button type="button" class="block w-full text-start" @click="openRun(row as AutomationRun)">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-ink">
                  {{ row.rule?.name ?? `#${row.automation_rule_id}` }}
                </p>
                <p class="mt-0.5 truncate text-caption text-muted">{{ row.event_key }}</p>
              </div>
              <BaseBadge :tone="runStatusTone(row.status)" dot>{{ row.status_label }}</BaseBadge>
            </div>
            <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
              <div>
                <dt class="text-caption text-muted">{{ t('automation.trigger') }}</dt>
                <dd class="text-ink">{{ row.trigger_label }}</dd>
              </div>
              <div>
                <dt class="text-caption text-muted">{{ t('automation.matched') }}</dt>
                <dd class="text-ink">{{ matchedLabel(row as AutomationRun) }}</dd>
              </div>
              <div class="col-span-2">
                <dt class="text-caption text-muted">{{ t('automation.started') }}</dt>
                <dd class="text-ink">{{ formatDateTime(row.started_at) }}</dd>
              </div>
            </dl>
          </button>
        </template>

        <tr v-for="run in runs" :key="run.id" class="cursor-pointer" @click="openRun(run)">
            <td class="px-4 py-3">
              <p class="font-medium text-ink">{{ run.rule?.name ?? `#${run.automation_rule_id}` }}</p>
              <p class="mt-0.5 line-clamp-1 text-caption text-subtle">{{ run.event_key }}</p>
            </td>

            <td class="px-4 py-3 text-muted">{{ run.trigger_label }}</td>

            <td class="px-4 py-3">
              <BaseBadge :tone="runStatusTone(run.status)" dot>{{ run.status_label }}</BaseBadge>
            </td>

            <td class="px-4 py-3 text-muted">{{ matchedLabel(run) }}</td>

            <td class="px-4 py-3 text-muted">{{ formatDateTime(run.started_at) }}</td>

            <td class="px-4 py-3 text-end">
              <BaseButton size="sm" variant="ghost" :aria-label="t('action.viewDetails')" @click.stop="openRun(run)">
                {{ t('action.view') }}
              </BaseButton>
            </td>
          </tr>

          <template #empty>
            <BaseEmptyState
              :icon="Clock"
              :title="t('automation.emptyRunsTitle')"
              :description="t('automation.emptyRunsBody')"
            />
          </template>

          <template #footer>
            <BasePagination v-if="runMeta" :meta="runMeta" :disabled="runsLoading" @change="runPage = $event" />
          </template>
      </ResponsiveTable>
    </template>

    <!-- ------------------------------------------------------------ tasks -->
    <template v-if="tab === 'tasks'">
      <div class="flex flex-wrap items-end gap-3 md:hidden">
        <BaseButton variant="secondary" :icon="Filter" class="min-h-11 flex-1" @click="openTasksSheet">
          {{ t('action.filters') }}
          <span
            v-if="activeTaskFilterCount"
            class="grid min-w-5 place-items-center rounded-full bg-brand-soft px-1 text-[11px] font-semibold text-brand-ink"
          >
            {{ activeTaskFilterCount }}
          </span>
        </BaseButton>
        <BaseButton
          variant="secondary"
          :icon="RefreshCw"
          class="min-h-11"
          :loading="tasksLoading"
          :aria-label="t('action.refresh')"
          @click="loadTasks"
        />
      </div>

      <div class="hidden flex-wrap items-end gap-3 md:flex">
        <BaseSelect
          v-model="taskStatus"
          class="w-48"
          :label="t('common.status')"
          :options="taskStatusOptions"
        />

        <BaseSelect
          v-model="taskMine"
          class="w-48"
          :label="t('automation.assignee')"
          :options="taskScopeOptions"
        />

        <BaseButton
          v-if="taskStatus || taskMine"
          variant="ghost"
          @click="resetTaskFilters"
        >
          {{ t('action.clearAll') }}
        </BaseButton>

        <BaseButton variant="secondary" :icon="RefreshCw" :loading="tasksLoading" @click="loadTasks">
          {{ t('action.refresh') }}
        </BaseButton>
      </div>

      <FiltersBottomSheet
        v-model:open="tasksSheetOpen"
        :active-count="activeTaskFilterCount"
        @apply="applyTasksSheet"
        @reset="resetTasksSheet"
      >
        <BaseSelect
          v-model="taskDraft.status"
          class="w-full"
          :label="t('common.status')"
          :options="taskStatusOptions"
        />
        <BaseSelect
          v-model="taskDraft.mine"
          class="w-full"
          :label="t('automation.assignee')"
          :options="taskScopeOptions"
        />
      </FiltersBottomSheet>

      <BaseAlert v-if="tasksError" tone="danger">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span>{{ tasksError }}</span>
          <BaseButton size="sm" variant="secondary" @click="loadTasks">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <ResponsiveTable :columns="taskColumns" :loading="tasksLoading" :rows="tasks">
        <template #card="{ row }">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <p class="truncate text-sm font-semibold text-ink">{{ row.title }}</p>
              <p v-if="row.description" class="mt-1 line-clamp-2 text-small text-muted">
                {{ row.description }}
              </p>
            </div>
            <BaseBadge :tone="taskStatusTone(row.status)" dot>{{ row.status_label }}</BaseBadge>
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
            <div>
              <dt class="text-caption text-muted">{{ t('automation.rule') }}</dt>
              <dd class="truncate text-ink">{{ row.rule?.name ?? '—' }}</dd>
            </div>
            <div>
              <dt class="text-caption text-muted">{{ t('automation.assignee') }}</dt>
              <dd class="truncate text-ink">{{ row.assignee?.name ?? t('automation.unassigned') }}</dd>
            </div>
            <div>
              <dt class="text-caption text-muted">{{ t('automation.priority') }}</dt>
              <dd class="text-ink">{{ priorityLabel(row.priority) }}</dd>
            </div>
            <div>
              <dt class="text-caption text-muted">{{ t('automation.due') }}</dt>
              <dd class="text-ink">{{ row.due_at ? formatDateTime(row.due_at) : t('automation.noDue') }}</dd>
            </div>
          </dl>
          <div v-if="row.status === 'open'" class="mt-3 flex gap-2 border-t border-line pt-3">
            <BaseButton
              size="lg"
              variant="secondary"
              class="min-h-11 flex-1"
              :icon="CheckCircle2"
              :loading="taskBusyId === row.id"
              @click="setTaskStatus(row as AutomationTask, 'completed')"
            >
              {{ t('automation.complete') }}
            </BaseButton>
            <BaseButton
              size="lg"
              variant="ghost"
              class="min-h-11"
              :disabled="taskBusyId === row.id"
              @click="setTaskStatus(row as AutomationTask, 'dismissed')"
            >
              {{ t('automation.dismiss') }}
            </BaseButton>
          </div>
        </template>

        <tr v-for="task in tasks" :key="task.id">
            <td class="px-4 py-3">
              <p class="font-medium text-ink">{{ task.title }}</p>
              <p v-if="task.description" class="mt-0.5 line-clamp-1 text-caption text-subtle">
                {{ task.description }}
              </p>
            </td>

            <td class="px-4 py-3 text-muted">{{ task.rule?.name ?? '—' }}</td>

            <td class="px-4 py-3 text-muted">
              {{ task.assignee?.name ?? t('automation.unassigned') }}
            </td>

            <td class="px-4 py-3">
              <BaseBadge :tone="task.priority === 'urgent' || task.priority === 'high' ? 'warning' : 'neutral'">
                {{ priorityLabel(task.priority) }}
              </BaseBadge>
            </td>

            <td class="px-4 py-3">
              <BaseBadge :tone="taskStatusTone(task.status)" dot>{{ task.status_label }}</BaseBadge>
            </td>

            <td class="px-4 py-3 text-muted">
              {{ task.due_at ? formatDateTime(task.due_at) : t('automation.noDue') }}
            </td>

            <td class="px-4 py-3">
              <div v-if="task.status === 'open'" class="flex justify-end gap-1">
                <BaseButton
                  size="sm"
                  variant="secondary"
                  :icon="CheckCircle2"
                  :loading="taskBusyId === task.id"
                  @click="setTaskStatus(task, 'completed')"
                >
                  {{ t('automation.complete') }}
                </BaseButton>

                <BaseButton
                  size="sm"
                  variant="ghost"
                  :disabled="taskBusyId === task.id"
                  @click="setTaskStatus(task, 'dismissed')"
                >
                  {{ t('automation.dismiss') }}
                </BaseButton>
              </div>

              <p v-else class="text-end text-caption text-subtle">
                {{ task.completed_at ? formatDateTime(task.completed_at) : '—' }}
              </p>
            </td>
          </tr>

          <template #empty>
            <BaseEmptyState
              :icon="CheckCircle2"
              :title="t('automation.emptyTasksTitle')"
              :description="t('automation.emptyTasksBody')"
            />
          </template>

          <template #footer>
            <BasePagination v-if="taskMeta" :meta="taskMeta" :disabled="tasksLoading" @change="taskPage = $event" />
          </template>
      </ResponsiveTable>
    </template>

    <!-- ------------------------------------------------------------ editor -->
    <BaseModal
      :open="formOpen"
      :title="editingId === null ? t('automation.createRuleTitle') : t('automation.editRuleTitle')"
      size="xl"
      @close="formOpen = false"
    >
      <form class="space-y-6" @submit.prevent="save">
        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.name"
            :label="t('automation.name')"
            required
            :error="fieldErrors.name"
          />

          <BaseSelect
            v-model="form.status"
            :label="t('common.status')"
            :options="[
              { value: 'paused', label: t('automation.statusPaused') },
              { value: 'active', label: t('automation.statusActive') },
            ]"
            :hint="t('automation.statusHint')"
            :error="fieldErrors.status"
          />

          <BaseSelect
            v-model="form.trigger"
            :label="t('automation.trigger')"
            :options="triggerOptions.filter((option) => option.value !== '')"
            :error="fieldErrors.trigger"
            @update:model-value="onTriggerChange"
          />

          <BaseSelect
            v-model="form.store_id"
            :label="t('common.store')"
            :options="storeOptions"
            :hint="t('automation.storeHint')"
            :error="fieldErrors.store_id"
          />

          <BaseInput
            v-model="form.cooldown_seconds"
            type="number"
            min="0"
            :label="t('automation.cooldown')"
            :hint="t('automation.cooldownHint')"
            :error="fieldErrors.cooldown_seconds"
          />

          <BaseTextarea
            v-model="form.description"
            :label="t('automation.description')"
            :placeholder="t('automation.descriptionPlaceholder')"
            :rows="3"
            :error="fieldErrors.description"
          />
        </div>

        <!-- conditions -->
        <section class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 class="text-h4 font-semibold text-ink">{{ t('automation.conditions') }}</h3>
              <p class="mt-1 text-small text-muted">{{ t('automation.conditionsHint') }}</p>
            </div>

            <BaseButton size="sm" variant="secondary" :icon="Plus" @click="addCondition">
              {{ t('automation.addCondition') }}
            </BaseButton>
          </div>

          <BaseAlert v-if="fieldErrors.conditions" tone="danger">{{ fieldErrors.conditions }}</BaseAlert>

          <div
            v-if="form.conditions.length === 0"
            class="rounded-lg border border-dashed border-line bg-surface-2/50 px-4 py-5 text-center text-small text-muted"
          >
            {{ t('automation.noConditions') }}
          </div>

          <div
            v-for="(condition, index) in form.conditions"
            :key="index"
            class="grid grid-cols-1 gap-3 rounded-lg border border-line p-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
          >
            <BaseSelect
              v-model="condition.field"
              :label="t('automation.field')"
              :options="fieldOptions"
              :error="conditionError(index, 'field')"
            />

            <BaseSelect
              v-model="condition.operator"
              :label="t('automation.operator')"
              :options="operatorOptions"
              :error="conditionError(index, 'operator')"
            />

            <template v-if="operatorDefinition(condition.operator)?.needs_value">
              <BaseSelect
                v-if="conditionValueOptions(condition).length > 0 && !operatorDefinition(condition.operator)?.multiple"
                v-model="condition.value"
                :label="t('automation.value')"
                :options="conditionValueOptions(condition)"
                :placeholder="t('automation.chooseValue')"
                :hint="operatorDefinition(condition.operator)?.multiple ? t('automation.multipleValuesHint') : undefined"
                :error="conditionError(index, 'value')"
              />

              <BaseInput
                v-else
                v-model="condition.value"
                :label="t('automation.value')"
                :type="fieldDefinition(condition.field)?.type === 'number' ? 'number' : 'text'"
                :hint="operatorDefinition(condition.operator)?.multiple ? t('automation.multipleValuesHint') : undefined"
                :error="conditionError(index, 'value')"
              />
            </template>

            <div v-else class="hidden sm:block" />

            <div class="flex items-end justify-end pb-1">
              <BaseButton
                size="sm"
                variant="ghost"
                :icon="Trash2"
                :aria-label="t('automation.removeCondition')"
                @click="removeCondition(index)"
              />
            </div>
          </div>
        </section>

        <!-- actions -->
        <section class="space-y-3">
          <div class="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 class="text-h4 font-semibold text-ink">{{ t('automation.actionsTitle') }}</h3>
              <p class="mt-1 text-small text-muted">{{ t('automation.actionsHint') }}</p>
            </div>

            <BaseButton size="sm" variant="secondary" :icon="Plus" @click="addAction">
              {{ t('automation.addAction') }}
            </BaseButton>
          </div>

          <BaseAlert v-if="fieldErrors.actions" tone="danger">{{ fieldErrors.actions }}</BaseAlert>

          <div
            v-for="(action, index) in form.actions"
            :key="index"
            class="space-y-4 rounded-lg border border-line p-4"
          >
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
              <BaseSelect
                v-model="action.type"
                :label="t('automation.action')"
                :options="actionTypeOptions"
                :hint="actionDefinition(action.type)?.description"
                @update:model-value="onActionTypeChange(action)"
              />

              <BaseButton
                size="sm"
                variant="ghost"
                :icon="Trash2"
                :aria-label="t('automation.removeAction')"
                @click="removeAction(index)"
              />
            </div>

            <template v-if="action.type === 'notify_team'">
              <BaseTextarea
                v-model="action.message"
                :label="t('automation.notifyMessage')"
                :hint="t('automation.templateHint')"
                :rows="3"
                :error="actionError(index, 'message')"
              />
            </template>

            <template v-else-if="action.type === 'create_task'">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <BaseInput
                  v-model="action.title"
                  :label="t('automation.taskTitle')"
                  :hint="t('automation.templateHint')"
                  required
                  :error="actionError(index, 'title')"
                />

                <BaseSelect
                  v-model="action.priority"
                  :label="t('automation.priority')"
                  :options="priorityOptions"
                  :error="actionError(index, 'priority')"
                />

                <BaseInput
                  v-model="action.assigned_to"
                  type="number"
                  min="1"
                  :label="t('automation.assigneeId')"
                  :hint="t('automation.assigneeHint')"
                  :error="actionError(index, 'assigned_to')"
                />

                <BaseInput
                  v-model="action.due_in_days"
                  type="number"
                  min="1"
                  max="365"
                  :label="t('automation.dueInDays')"
                  :error="actionError(index, 'due_in_days')"
                />
              </div>

              <BaseTextarea
                v-model="action.description"
                :label="t('automation.taskDescription')"
                :hint="t('automation.templateHint')"
                :rows="3"
                :error="actionError(index, 'description')"
              />
            </template>

            <template v-else-if="action.type === 'propose_ai_action'">
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <BaseSelect
                  v-model="action.action_type"
                  :label="t('automation.aiActionType')"
                  :options="aiActionTypeOptions"
                  :error="actionError(index, 'action_type')"
                />

                <BaseInput
                  v-model="action.summary"
                  :label="t('automation.aiSummary')"
                  :hint="t('automation.templateHint')"
                  :error="actionError(index, 'summary')"
                />
              </div>

              <BaseTextarea
                v-model="action.payload"
                :label="t('automation.aiPayload')"
                :hint="t('automation.aiPayloadHint')"
                :rows="6"
                :error="actionError(index, 'payload')"
                dir="ltr"
                class="font-mono"
              />
            </template>

            <template v-else-if="action.type === 'send_customer_email'">
              <BaseInput
                v-model="action.subject"
                :label="t('automation.emailSubject')"
                :hint="t('automation.templateHint')"
                required
                :error="actionError(index, 'subject')"
              />

              <BaseTextarea
                v-model="action.body"
                :label="t('automation.emailBody')"
                :hint="t('automation.emailBodyHint')"
                :rows="4"
                :error="actionError(index, 'body')"
              />
            </template>
          </div>
        </section>

        <div class="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="secondary" @click="formOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton type="submit" :loading="saving">{{ t('action.save') }}</BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- ------------------------------------------------------------ install -->
    <BaseModal
      :open="installOpen"
      :title="t('automation.installTitle', { name: installTemplate?.name ?? '' })"
      size="lg"
      @close="installOpen = false"
    >
      <form class="space-y-5" @submit.prevent="submitInstall">
        <BaseAlert v-if="installError" tone="danger">{{ installError }}</BaseAlert>

        <p v-if="installTemplate?.description" class="text-small text-muted">
          {{ installTemplate.description }}
        </p>

        <BaseSelect
          v-model="installStore"
          :label="t('automation.scope')"
          :options="installStoreOptions"
          :hint="t('automation.installScopeHint')"
        />

        <p class="rounded-lg border border-line bg-surface-2/50 px-4 py-3 text-small text-muted">
          {{ t('automation.installPausedHint') }}
        </p>

        <div
          v-for="field in installTemplate?.configuration_schema ?? []"
          :key="field.key"
        >
          <BaseSwitch
            v-if="field.type === 'boolean'"
            :model-value="configBoolean(installValues[field.key])"
            :label="field.label"
            :hint="field.help ?? undefined"
            @update:model-value="setInstallValue(field.key, $event)"
          />

          <BaseSelect
            v-else-if="field.type === 'select'"
            :model-value="configText(installValues[field.key])"
            :label="field.label"
            :options="field.options ?? []"
            :hint="field.help ?? undefined"
            :error="installErrors[field.key]"
            @update:model-value="setInstallValue(field.key, $event)"
          />

          <BaseTextarea
            v-else-if="field.type === 'textarea'"
            :model-value="configText(installValues[field.key])"
            :label="field.label"
            :hint="field.help ?? undefined"
            :rows="3"
            :error="installErrors[field.key]"
            @update:model-value="setInstallValue(field.key, $event)"
          />

          <BaseInput
            v-else
            :model-value="configText(installValues[field.key])"
            :type="field.type === 'number' || field.type === 'integer' ? 'number' : 'text'"
            :label="field.label"
            :hint="field.help ?? undefined"
            :min="field.min ?? undefined"
            :max="field.max ?? undefined"
            :required="field.required"
            :error="installErrors[field.key]"
            @update:model-value="setInstallValue(field.key, $event)"
          />
        </div>

        <p
          v-if="(installTemplate?.configuration_schema ?? []).length === 0"
          class="text-small text-muted"
        >
          {{ t('automation.noConfiguration') }}
        </p>

        <div class="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="secondary" @click="installOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton type="submit" :loading="installing">{{ t('automation.install') }}</BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- ---------------------------------------------------------- configure -->
    <BaseModal
      :open="configOpen"
      :title="t('automation.configureTitle', { name: configInstallation?.template?.name ?? '' })"
      size="lg"
      @close="configOpen = false"
    >
      <form class="space-y-5" @submit.prevent="saveConfiguration">
        <BaseAlert v-if="configError" tone="danger">{{ configError }}</BaseAlert>

        <p class="text-small text-muted">{{ t('automation.configureHint') }}</p>

        <BaseAlert v-if="configInstallation?.template_customized" tone="warning">
          {{ t('automation.configureCustomizedHint') }}
        </BaseAlert>

        <div
          v-for="field in configInstallation?.template?.configuration_schema ?? []"
          :key="field.key"
        >
          <BaseSwitch
            v-if="field.type === 'boolean'"
            :model-value="configBoolean(configValues[field.key])"
            :label="field.label"
            :hint="field.help ?? undefined"
            @update:model-value="setConfigValueField(field.key, $event)"
          />

          <BaseSelect
            v-else-if="field.type === 'select'"
            :model-value="configText(configValues[field.key])"
            :label="field.label"
            :options="field.options ?? []"
            :hint="field.help ?? undefined"
            :error="configErrors[field.key]"
            @update:model-value="setConfigValueField(field.key, $event)"
          />

          <BaseTextarea
            v-else-if="field.type === 'textarea'"
            :model-value="configText(configValues[field.key])"
            :label="field.label"
            :hint="field.help ?? undefined"
            :rows="3"
            :error="configErrors[field.key]"
            @update:model-value="setConfigValueField(field.key, $event)"
          />

          <BaseInput
            v-else
            :model-value="configText(configValues[field.key])"
            :type="field.type === 'number' || field.type === 'integer' ? 'number' : 'text'"
            :label="field.label"
            :hint="field.help ?? undefined"
            :min="field.min ?? undefined"
            :max="field.max ?? undefined"
            :required="field.required"
            :error="configErrors[field.key]"
            @update:model-value="setConfigValueField(field.key, $event)"
          />
        </div>

        <div class="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="secondary" @click="configOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton type="submit" :loading="configSaving">{{ t('action.save') }}</BaseButton>
        </div>
      </form>
    </BaseModal>

    <!-- ------------------------------------------------------- update preview -->
    <BaseModal
      :open="previewOpen"
      :title="t('automation.updateTitle')"
      size="lg"
      @close="previewOpen = false"
    >
      <div class="space-y-5">
        <div v-if="previewLoading" class="py-8 text-center text-small text-muted">
          {{ t('action.loading') }}
        </div>

        <template v-else>
          <BaseAlert v-if="previewError" tone="danger">{{ previewError }}</BaseAlert>

          <template v-if="preview">
            <BaseAlert v-if="!preview.available" tone="info">
              {{ t('automation.noUpdate') }}
            </BaseAlert>

            <template v-else>
              <div class="flex flex-wrap items-center gap-2">
                <BaseBadge tone="neutral">
                  {{ t('automation.versionFromTo', {
                    from: preview.installed_version ?? '',
                    to: preview.current_version ?? '',
                  }) }}
                </BaseBadge>
                <BaseBadge v-if="preview.customized" tone="warning" dot>
                  {{ t('automation.customized') }}
                </BaseBadge>
              </div>

              <BaseAlert v-if="preview.customized" tone="warning">
                {{ t('automation.customizedUpdateWarning') }}
              </BaseAlert>

              <dl v-if="preview.changelog" class="space-y-1">
                <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
                  {{ t('automation.changelog') }}
                </dt>
                <dd class="text-small text-ink">{{ preview.changelog }}</dd>
              </dl>

              <div v-if="preview.definition" class="space-y-2">
                <h4 class="text-h4 font-semibold text-ink">{{ t('automation.updateContents') }}</h4>
                <div class="rounded-lg border border-line p-3">
                  <p class="text-sm font-medium text-ink">{{ preview.definition.name }}</p>
                  <p class="mt-1 text-small text-muted">{{ preview.definition.description }}</p>
                  <ul class="mt-3 space-y-1 text-small text-muted">
                    <li v-for="(action, index) in preview.definition.actions" :key="index">
                      <span class="font-mono text-caption text-subtle">{{ action.type }}</span>
                      <span class="ms-2">{{ action.config.message || action.config.title || action.config.subject || '' }}</span>
                    </li>
                  </ul>
                </div>
              </div>
            </template>
          </template>
        </template>

        <div class="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
          <BaseButton variant="secondary" @click="previewOpen = false">{{ t('action.cancel') }}</BaseButton>
          <BaseButton
            v-if="preview?.available"
            :variant="preview.customized ? 'danger' : 'primary'"
            :loading="applyingUpdate"
            @click="applyPreviewUpdate(preview.customized === true)"
          >
            {{ preview.customized ? t('automation.replaceCustomized') : t('automation.applyUpdate') }}
          </BaseButton>
        </div>
      </div>
    </BaseModal>

    <!-- ------------------------------------------------------------- run detail -->
    <BaseModal
      :open="runOpen"
      :title="t('automation.runDetail')"
      size="lg"
      @close="runOpen = false"
    >
      <div v-if="selectedRun" class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2">
            <BaseBadge :tone="runStatusTone(selectedRun.status)" dot>
              {{ selectedRun.status_label }}
            </BaseBadge>
            <span class="text-small text-muted">{{ selectedRun.trigger_label }}</span>
            <span class="text-small text-subtle">·</span>
            <span class="font-mono text-caption text-subtle">{{ selectedRun.event_key }}</span>
          </div>

          <BaseButton
            v-if="canRetryRun(selectedRun)"
            size="sm"
            variant="secondary"
            :icon="RefreshCw"
            :loading="retryingRun"
            @click="retrySelectedRun"
          >
            {{ t('automation.retry') }}
          </BaseButton>
        </div>

        <p v-if="runDetailLoading" class="text-small text-muted">{{ t('action.loading') }}</p>
        <BaseAlert v-if="runDetailError" tone="danger">{{ runDetailError }}</BaseAlert>

        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.rule') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ selectedRun.rule?.name ?? `#${selectedRun.automation_rule_id}` }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.matched') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ matchedLabel(selectedRun) }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.source') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ selectedRun.source ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.attempts') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ selectedRun.attempts }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.duration') }}
            </dt>
            <dd class="mt-0.5 text-ink">
              {{ selectedRun.duration_ms === null ? '—' : `${selectedRun.duration_ms} ms` }}
            </dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.queued') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ formatDateTime(selectedRun.queued_at) }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.started') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ formatDateTime(selectedRun.started_at) }}</dd>
          </div>
          <div>
            <dt class="text-caption font-semibold uppercase tracking-wide text-muted">
              {{ t('automation.finished') }}
            </dt>
            <dd class="mt-0.5 text-ink">{{ formatDateTime(selectedRun.finished_at) }}</dd>
          </div>
        </dl>

        <BaseAlert v-if="selectedRun.error" :tone="selectedRun.status === 'skipped' ? 'info' : 'danger'">
          <p class="font-medium">{{ t('automation.error') }}</p>
          <p class="mt-1 break-words">{{ selectedRun.error }}</p>
        </BaseAlert>

        <section v-if="selectedRun.actions.length > 0" class="space-y-2">
          <h4 class="text-h4 font-semibold text-ink">{{ t('automation.actionsResult') }}</h4>

          <div
            v-for="result in selectedRun.actions"
            :key="result.index"
            class="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-line p-3"
          >
            <div class="min-w-0">
              <p class="text-sm font-medium text-ink">{{ result.summary }}</p>
              <p class="mt-0.5 font-mono text-caption text-subtle">{{ result.type }}</p>
              <p
                v-if="typeof result.data?.reason === 'string'"
                class="mt-1 text-caption text-subtle"
              >
                {{ t('automation.skipReason') }}: <span class="font-mono">{{ result.data.reason }}</span>
              </p>
            </div>
            <BaseBadge
              :tone="result.status === 'completed' ? 'success' : result.status === 'skipped' ? 'neutral' : 'danger'"
              dot
            >
              {{ result.status }}
            </BaseBadge>
          </div>
        </section>

        <section v-if="(selectedRun.logs ?? []).length > 0" class="space-y-2">
          <h4 class="text-h4 font-semibold text-ink">{{ t('automation.logs') }}</h4>

          <div class="space-y-2">
            <div
              v-for="log in selectedRun.logs"
              :key="log.id"
              class="rounded-lg border border-line p-3"
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <BaseBadge :tone="logLevelTone(log.level)">{{ log.level }}</BaseBadge>
                <span class="text-caption text-subtle">{{ formatDateTime(log.created_at) }}</span>
              </div>
              <p class="mt-2 text-sm text-ink">{{ log.message }}</p>
              <pre
                v-if="Object.keys(log.context).length > 0"
                class="mt-2 max-h-40 overflow-auto rounded-md bg-surface-2 p-2 text-caption text-muted"
                dir="ltr"
              >{{ JSON.stringify(log.context, null, 2) }}</pre>
            </div>
          </div>
        </section>

        <section class="space-y-2">
          <h4 class="text-h4 font-semibold text-ink">{{ t('automation.context') }}</h4>
          <pre
            class="max-h-72 overflow-auto rounded-lg bg-surface-2 p-3 text-caption text-ink"
            dir="ltr"
          >{{ JSON.stringify(selectedRun.context, null, 2) }}</pre>
        </section>
      </div>
    </BaseModal>

    <!-- ------------------------------------------------------------- delete -->
    <BaseModal
      :open="pendingDelete !== null"
      :title="t('automation.deleteTitle')"
      size="sm"
      @close="pendingDelete = null"
    >
      <p class="text-body text-muted">
        {{ t('automation.deleteBody', { name: pendingDelete?.name ?? '' }) }}
      </p>

      <div class="mt-6 flex justify-end gap-2">
        <BaseButton variant="secondary" @click="pendingDelete = null">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="deleting" @click="confirmDelete">
          {{ t('action.delete') }}
        </BaseButton>
      </div>
    </BaseModal>

    <!-- ---------------------------------------------------- remove installation -->
    <BaseModal
      :open="pendingInstallation !== null"
      :title="t('automation.removeTitle')"
      size="sm"
      @close="pendingInstallation = null"
    >
      <p class="text-body text-muted">
        {{ t('automation.removeBody', { name: pendingInstallation?.template?.name ?? '' }) }}
      </p>

      <div class="mt-6 flex justify-end gap-2">
        <BaseButton variant="secondary" @click="pendingInstallation = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="removingInstallation" @click="confirmRemoveInstallation">
          {{ t('automation.remove') }}
        </BaseButton>
      </div>
    </BaseModal>

    <AITranslationAssistant
      v-if="translationTarget"
      v-model:open="translationOpen"
      entity="automation_rule"
      :record-id="translationTarget.id"
      :entity-name="translationTarget.name"
      @changed="loadRules"
    />
  </div>
</template>
