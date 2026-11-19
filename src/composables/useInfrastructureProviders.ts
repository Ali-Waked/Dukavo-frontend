import { computed, ref } from 'vue'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { catalogueEntries, INFRASTRUCTURE_DEFAULT_PERMISSIONS } from '@/lib/platformInfrastructure'
import * as infrastructure from '@/services/platformInfrastructureService'
import type {
  EmailProviderPayload,
  EmailProviderResource,
  InfrastructureCatalogueResponse,
  InfrastructureConfigValues,
  InfrastructureKind,
  InfrastructureNamedOption,
  InfrastructurePermissions,
  InfrastructureProvider,
  InfrastructureProviderPayload,
  InfrastructureTestResult,
  StorageProviderPayload,
  StorageProviderResource,
} from '@/types/infrastructure'

/**
 * Local, page-scoped state for one provider list.
 *
 * Deliberately not a Pinia store: form values (especially secret fields) live
 * only inside the modal component and the last request payload is dropped as
 * soon as it resolves. Nothing here is persisted.
 */

function idOf(provider: InfrastructureProvider): string {
  return String(provider.id)
}

function failureMessage(caught: unknown, fallback: string): string {
  return caught instanceof ApiError && caught.message ? caught.message : fallback
}

export function useInfrastructureProviders(kind: InfrastructureKind) {
  const { t } = useI18n()
  const toast = useToast()

  const catalogue = ref<InfrastructureCatalogueResponse | null>(null)
  const providers = ref<InfrastructureProvider[]>([])
  const loading = ref(true)
  const loadError = ref<string | null>(null)
  const saving = ref(false)
  const busyId = ref<string | null>(null)
  const testingId = ref<string | null>(null)
  const testResults = ref<Record<string, InfrastructureTestResult>>({})
  const formOpen = ref(false)
  const editing = ref<InfrastructureProvider | null>(null)
  const formError = ref<string | null>(null)

  const entries = computed(() =>
    catalogue.value ? catalogueEntries(catalogue.value.catalog, kind) : [],
  )
  const options = computed<InfrastructureNamedOption[]>(() =>
    kind === 'email'
      ? (catalogue.value?.purposes ?? [])
      : (catalogue.value?.categories ?? []),
  )
  const permissions = computed<InfrastructurePermissions>(
    () => catalogue.value?.permissions ?? INFRASTRUCTURE_DEFAULT_PERMISSIONS,
  )
  const counts = computed(() =>
    kind === 'email'
      ? (catalogue.value?.counts.email_providers ?? providers.value.length)
      : (catalogue.value?.counts.storage_providers ?? providers.value.length),
  )

  function replace(provider: InfrastructureProvider): void {
    providers.value = providers.value.map((row) =>
      idOf(row) === idOf(provider) ? provider : row,
    )
  }

  async function load(): Promise<void> {
    loading.value = true
    loadError.value = null

    try {
      const [result, rows] = await Promise.all([
        infrastructure.fetchInfrastructureCatalogue(),
        kind === 'email'
          ? infrastructure.fetchEmailProviders()
          : infrastructure.fetchStorageProviders(),
      ])

      catalogue.value = result
      providers.value = rows
    } catch (caught) {
      loadError.value = failureMessage(caught, t('error.title'))
    } finally {
      loading.value = false
    }
  }

  function openCreate(): void {
    editing.value = null
    formError.value = null
    formOpen.value = true
  }

  function openEdit(provider: InfrastructureProvider): void {
    editing.value = provider
    formError.value = null
    formOpen.value = true
  }

  function closeForm(): void {
    formOpen.value = false
    editing.value = null
    formError.value = null
  }

  async function save(payload: InfrastructureProviderPayload): Promise<boolean> {
    if (!permissions.value.update) return false

    saving.value = true
    formError.value = null

    try {
      let provider: InfrastructureProvider

      if (kind === 'email') {
        const body = payload as EmailProviderPayload
        const result = editing.value
          ? await infrastructure.updateEmailProvider(editing.value.id, body)
          : await infrastructure.createEmailProvider(body)
        provider = result.provider
      } else {
        const body = payload as StorageProviderPayload
        const result = editing.value
          ? await infrastructure.updateStorageProvider(editing.value.id, body)
          : await infrastructure.createStorageProvider(body)
        provider = result.provider
      }

      if (editing.value && idOf(editing.value) === idOf(provider)) {
        replace(provider)
      } else {
        providers.value = [...providers.value, provider]
      }

      toast.success(t(editing.value ? 'infrastructure.updatedToast' : 'infrastructure.createdToast'))
      closeForm()
      return true
    } catch (caught) {
      formError.value = failureMessage(caught, t('error.title'))
      return false
    } finally {
      saving.value = false
    }
  }

  async function toggle(provider: InfrastructureProvider): Promise<void> {
    if (!permissions.value.update || busyId.value !== null) return

    busyId.value = idOf(provider)

    try {
      const result = kind === 'email'
        ? await infrastructure.toggleEmailProvider(provider.id, !provider.enabled)
        : await infrastructure.toggleStorageProvider(provider.id, !provider.enabled)
      replace(result.provider)
      toast.success(t(result.provider.enabled ? 'infrastructure.enabledToast' : 'infrastructure.disabledToast'))
    } catch (caught) {
      toast.error(failureMessage(caught, t('error.title')))
    } finally {
      busyId.value = null
    }
  }

  async function makeDefault(provider: InfrastructureProvider): Promise<void> {
    if (!permissions.value.update || busyId.value !== null || provider.is_default) return

    busyId.value = idOf(provider)

    try {
      const result = kind === 'email'
        ? await infrastructure.makeEmailProviderDefault(provider.id)
        : await infrastructure.makeStorageProviderDefault(provider.id)
      providers.value = providers.value.map((row) => ({
        ...row,
        is_default: idOf(row) === idOf(result.provider),
      }))
      toast.success(t('infrastructure.defaultToast'))
    } catch (caught) {
      toast.error(failureMessage(caught, t('error.title')))
    } finally {
      busyId.value = null
    }
  }

  async function remove(provider: InfrastructureProvider): Promise<void> {
    if (!permissions.value.update || busyId.value !== null) return

    busyId.value = idOf(provider)

    try {
      if (kind === 'email') {
        await infrastructure.deleteEmailProvider(provider.id)
      } else {
        await infrastructure.deleteStorageProvider(provider.id)
      }
      providers.value = providers.value.filter((row) => idOf(row) !== idOf(provider))
      const results = { ...testResults.value }
      delete results[idOf(provider)]
      testResults.value = results
      toast.success(t('infrastructure.deletedToast'))
    } catch (caught) {
      toast.error(failureMessage(caught, t('error.title')))
    } finally {
      busyId.value = null
    }
  }

  async function test(provider: InfrastructureProvider, recipient?: string): Promise<void> {
    if (!permissions.value.test || testingId.value !== null) return

    testingId.value = idOf(provider)

    try {
      const result = kind === 'email'
        ? recipient
          ? await infrastructure.sendEmailProviderTest(provider.id, recipient)
          : await infrastructure.testEmailProvider(provider.id)
        : await infrastructure.testStorageProvider(provider.id)

      testResults.value = { ...testResults.value, [idOf(provider)]: result }
      toast.success(t(recipient ? 'infrastructure.testEmailToast' : 'infrastructure.testToast'))
    } catch (caught) {
      toast.error(failureMessage(caught, t('error.title')))
    } finally {
      testingId.value = null
    }
  }

  function clearResult(provider: InfrastructureProvider): void {
    const results = { ...testResults.value }
    delete results[idOf(provider)]
    testResults.value = results
  }

  /** Hint values only — a configured secret never has a readable value here. */
  function secretHint(provider: InfrastructureProvider, key: string): string | null {
    return provider.secrets?.[key]?.hint ?? null
  }

  function initialValues(provider: EmailProviderResource | StorageProviderResource | null): InfrastructureConfigValues {
    if (!provider) return {}

    const values: InfrastructureConfigValues = {}
    for (const [key, value] of Object.entries(provider.settings ?? {})) {
      if (value === null || value === undefined || typeof value === 'object') continue
      values[key] = String(value)
    }

    return values
  }

  return {
    kind,
    catalogue,
    providers,
    loading,
    loadError,
    saving,
    busyId,
    testingId,
    testResults,
    formOpen,
    editing,
    formError,
    entries,
    options,
    permissions,
    counts,
    load,
    openCreate,
    openEdit,
    closeForm,
    save,
    toggle,
    makeDefault,
    remove,
    test,
    clearResult,
    secretHint,
    initialValues,
  }
}
