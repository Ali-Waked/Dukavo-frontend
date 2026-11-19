<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { Link2Off, RefreshCw, Search, Wrench } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import ConnectConnectionItem from '@/components/connect/ConnectConnectionItem.vue'
import {
  disconnectConnectConnection,
  fetchConnectCatalogue,
  fetchConnectProvider,
  testConnectConnection,
  updateConnectConnection,
} from '@/services/connectService'
import { localized } from '@/utils/connect'
import type {
  ConnectCatalogue,
  ConnectConnection,
  ConnectCredentialField,
  ConnectProvider,
} from '@/types/connect'

/**
 * The connection manager.
 *
 * One list across every provider. Editing is delegated to the provider detail
 * endpoint on demand, because that response is the only one that carries the
 * connection's masked credential fields. Nothing is edited optimistically.
 */
interface ConnectionRow {
  provider: ConnectProvider
  connection: ConnectConnection
}

const { t, locale } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations.manage'))
const arabic = computed(() => locale.value === 'ar')

const loading = ref(true)
const loadError = ref<string | null>(null)
const catalogue = ref<ConnectCatalogue | null>(null)
const search = ref('')
const stateFilter = ref('all')
const categoryFilter = ref('')

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    catalogue.value = await fetchConnectCatalogue()
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

const rows = computed<ConnectionRow[]>(() =>
  (catalogue.value?.providers ?? []).flatMap((provider) =>
    provider.connections.map((connection) => ({ provider, connection })),
  ),
)

const filtered = computed<ConnectionRow[]>(() => {
  const term = search.value.trim().toLowerCase()

  return rows.value.filter((row) => {
    if (categoryFilter.value !== '' && row.provider.category !== categoryFilter.value) {
      return false
    }

    const healthy = ['connected', 'operational', 'degraded'].includes(
      String(row.connection.state),
    )

    if (stateFilter.value === 'healthy' && !healthy) return false
    if (stateFilter.value === 'attention' && healthy) return false

    if (term === '') return true

    const haystack = [
      row.provider.name,
      row.provider.name_ar,
      row.connection.account_label,
      row.connection.external_account_id,
      row.connection.store_name,
    ]
      .join(' ')
      .toLowerCase()

    return haystack.includes(term)
  })
})

const summary = computed(() => {
  const healthy = rows.value.filter((row) =>
    ['connected', 'operational', 'degraded'].includes(String(row.connection.state)),
  ).length

  return {
    total: rows.value.length,
    healthy,
    attention: rows.value.length - healthy,
  }
})

const categories = computed(() => catalogue.value?.categories ?? [])

const stateOptions = computed(() => [
  { value: 'all', label: t('connect.filters.all') },
  { value: 'healthy', label: t('connect.filters.healthy') },
  { value: 'attention', label: t('connect.filters.attention') },
])

const categoryOptions = computed(() => [
  { value: '', label: t('connect.allCategories') },
  ...categories.value.map((entry) => ({
    value: entry.key,
    label: localized(entry.label, entry.label_ar, arabic.value),
  })),
])

function providerName(provider: ConnectProvider): string {
  return localized(provider.name, provider.name_ar, arabic.value)
}

/* --------------------------------------------------------------------- edit */

const editOpen = ref(false)
const editLoading = ref(false)
const editError = ref<string | null>(null)
const editFields = ref<Record<string, string[]>>({})
const editSaving = ref(false)
const editProvider = ref<ConnectProvider | null>(null)
const editConnection = ref<ConnectConnection | null>(null)
const editName = ref('')
const editCredentials = reactive<Record<string, string>>({})

const editCredentialFields = computed<ConnectCredentialField[]>(() =>
  (editConnection.value?.credential_fields ?? []).filter((field) => field.type !== 'scope'),
)

async function openEdit(connection: ConnectConnection): Promise<void> {
  const row = rows.value.find((entry) => entry.connection === connection)
  if (!row) return

  editProvider.value = row.provider
  editConnection.value = connection
  editName.value = connection.account_label ?? ''
  editError.value = null
  editFields.value = {}
  for (const key of Object.keys(editCredentials)) delete editCredentials[key]
  editOpen.value = true
  editLoading.value = true

  try {
    const detail = await fetchConnectProvider(row.provider.key)
    const fresh = detail.connections.find(
      (entry) => entry.id === connection.id && entry.source === connection.source,
    )
    if (fresh) editConnection.value = fresh
  } catch (caught) {
    editError.value = errorMessage(caught)
  } finally {
    editLoading.value = false
  }
}

async function submitEdit(): Promise<void> {
  const provider = editProvider.value
  const connection = editConnection.value
  if (!provider || !connection || editSaving.value) return

  editError.value = null
  editFields.value = {}

  const credentials: Record<string, string> = {}
  for (const field of editCredentialFields.value) {
    const value = (editCredentials[field.key] ?? '').trim()
    if (value !== '') credentials[field.key] = value
  }

  editSaving.value = true

  try {
    await updateConnectConnection(provider.key, connection.id, {
      name: editName.value.trim() === '' ? null : editName.value.trim(),
      credentials,
    })
    editOpen.value = false
    toast.success(t('connect.saved'))
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      editFields.value = caught.fields ?? {}
      editError.value = caught.message
    } else {
      editError.value = errorMessage(caught)
    }
  } finally {
    editSaving.value = false
  }
}

/* ------------------------------------------------------------------ actions */

const busyId = ref<number | null>(null)
const pendingDisconnect = ref<ConnectionRow | null>(null)
const disconnecting = ref(false)

/**
 * The child emits the connection; the row is what carries its provider, and
 * the dialog needs both to name the provider when the account has no label.
 */
function requestDisconnect(connection: ConnectConnection): void {
  const row = rows.value.find((entry) => entry.connection === connection)
  if (row) pendingDisconnect.value = row
}

async function test(connection: ConnectConnection): Promise<void> {
  if (busyId.value !== null) return
  busyId.value = connection.id

  try {
    const result = await testConnectConnection(connection.provider_key, connection.id)

    if (['connected', 'operational'].includes(String(result.state))) {
      toast.success(t('connect.tested'))
    } else {
      toast.warning(result.error_message || t('connect.testNeedsAttention'))
    }

    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

async function confirmDisconnect(): Promise<void> {
  const row = pendingDisconnect.value
  if (!row || disconnecting.value) return

  disconnecting.value = true

  try {
    await disconnectConnectConnection(row.provider.key, row.connection.id)
    pendingDisconnect.value = null
    toast.success(t('connect.disconnected'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    disconnecting.value = false
  }
}

function fieldHint(field: ConnectCredentialField): string {
  const help = localized(field.help, field.help_ar, arabic.value)
  const requirement = field.required ? t('connect.required') : t('connect.optional')
  const configured = field.configured ? ` · ${t('connect.configured')}` : ''

  return `${help} — ${requirement}${configured}`
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('connect.connectionsTitle')" :description="t('connect.connectionsPageBody')">
      <template #actions>
        <BaseButton variant="ghost" :icon="Link2Off" to="/connect">
          {{ t('connect.marketplace') }}
        </BaseButton>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('connect.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div class="mt-4 flex flex-wrap gap-2">
      <span class="rounded-full border border-line bg-surface px-3 py-1 text-sm text-muted">
        {{ t('connect.filters.total', { count: summary.total }) }}
      </span>
      <span class="rounded-full border border-success-border bg-success-soft px-3 py-1 text-sm text-success-ink">
        {{ t('connect.filters.healthyCount', { count: summary.healthy }) }}
      </span>
      <span
        v-if="summary.attention > 0"
        class="rounded-full border border-warning-border bg-warning-soft px-3 py-1 text-sm text-warning-ink"
      >
        {{ t('connect.filters.attentionCount', { count: summary.attention }) }}
      </span>
    </div>

    <div class="mt-4 grid gap-3 sm:grid-cols-3">
      <BaseInput
        v-model="search"
        type="search"
        :placeholder="t('connect.searchConnections')"
        :aria-label="t('connect.searchConnections')"
      >
        <template #prefix>
          <Search class="size-4" aria-hidden="true" />
        </template>
      </BaseInput>
      <BaseSelect v-model="stateFilter" :label="t('connect.filters.state')" :options="stateOptions" />
      <BaseSelect
        v-model="categoryFilter"
        :label="t('connect.filters.category')"
        :options="categoryOptions"
      />
    </div>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton v-for="index in 4" :key="index" block height="h-24" />
    </div>

    <BaseEmptyState
      v-else-if="rows.length === 0"
      :icon="Link2Off"
      :title="t('connect.noConnections')"
      :description="t('connect.noConnectionsBody')"
    >
      <template #action>
        <BaseButton :to="'/connect'">{{ t('connect.marketplace') }}</BaseButton>
      </template>
    </BaseEmptyState>

    <BaseEmptyState
      v-else-if="filtered.length === 0"
      :icon="Wrench"
      :title="t('connect.filters.emptyTitle')"
      :description="t('connect.filters.emptyBody')"
    />

    <div v-else class="mt-4 space-y-3">
      <ConnectConnectionItem
        v-for="row in filtered"
        :key="`${row.connection.source}-${row.connection.id}`"
        :connection="row.connection"
        :provider-name="providerName(row.provider)"
        :can-manage="canManage"
        :busy="busyId === row.connection.id"
        @test="test"
        @edit="openEdit"
        @disconnect="requestDisconnect"
      />
    </div>

    <!-- Edit -->
    <BaseModal
      :open="editOpen"
      :title="t('connect.editTitle')"
      :description="t('connect.editBody')"
      size="lg"
      @close="editOpen = false"
    >
      <div v-if="editLoading" class="space-y-3">
        <BaseSkeleton block height="h-10" />
        <BaseSkeleton block height="h-10" />
      </div>

      <form v-else class="space-y-4" @submit.prevent="submitEdit">
        <BaseAlert v-if="editError" tone="danger">{{ editError }}</BaseAlert>

        <BaseInput v-model="editName" :label="t('connect.name')" :error="editFields.name?.[0]" />

        <fieldset v-if="editCredentialFields.length > 0" class="space-y-4">
          <legend class="text-sm font-semibold text-ink">{{ t('connect.credentials') }}</legend>
          <p class="text-caption text-muted">{{ t('connect.editSecretHint') }}</p>

          <BaseInput
            v-for="field in editCredentialFields"
            :key="field.key"
            v-model="editCredentials[field.key]"
            :label="localized(field.label, field.label_ar, arabic)"
            :type="field.secret ? 'password' : 'text'"
            :placeholder="field.configured && field.secret ? t('connect.secretPlaceholder') : field.help"
            :hint="fieldHint(field)"
            :error="editFields[`credentials.${field.key}`]?.[0]"
            autocomplete="off"
          />
        </fieldset>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="editOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="editSaving" :disabled="editLoading" @click="submitEdit">
          {{ t('action.save') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Disconnect -->
    <BaseModal
      :open="pendingDisconnect !== null"
      :title="
        t('connect.disconnectTitle', {
          name:
            pendingDisconnect?.connection.account_label ??
            (pendingDisconnect ? providerName(pendingDisconnect.provider) : ''),
        })
      "
      :description="t('connect.disconnectBody')"
      size="sm"
      @close="pendingDisconnect = null"
    >
      <template #footer>
        <BaseButton variant="ghost" @click="pendingDisconnect = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="disconnecting" @click="confirmDisconnect">
          {{ t('connect.disconnect') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
