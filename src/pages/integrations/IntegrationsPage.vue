<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  AlertTriangle,
  Copy,
  Link2Off,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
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
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { statusTone } from '@/utils/status'
import { fetchStores } from '@/services/storeService'
import {
  createIntegration,
  deleteIntegration,
  fetchIntegrations,
  reconnectIntegration,
  testIntegration,
  updateIntegration,
} from '@/services/integrationService'
import type {
  ChannelConnection,
  ChannelDefinition,
  ChannelHealth,
  CredentialField,
} from '@/types/integrations'
import type { Store } from '@/types/catalogue'
import type { MessageKey } from '@/i18n'

/**
 * The merchant integration centre.
 *
 * Every channel the installation declares is listed, whether or not the
 * workspace can use it yet. A channel that awaits provider access says so in
 * plain words instead of offering a button that cannot work. Credential values
 * are write-only: the form shows which fields the server already holds, and a
 * blank field means "keep what is stored".
 */

const { t } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const canManage = computed(() => auth.can('integrations.manage'))

const loading = ref(true)
const loadError = ref<string | null>(null)
const channels = ref<ChannelDefinition[]>([])
const stores = ref<Store[]>([])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError ? caught.message : t('error.title')
}

const capabilityKeys = [
  'text',
  'image',
  'document',
  'audio',
  'voice',
  'video',
  'template',
  'delivery_status',
  'read_status',
  'media_download',
  'typing',
] as const

type CapabilityKey = (typeof capabilityKeys)[number]

const capabilityLabels: Record<CapabilityKey, MessageKey> = {
  text: 'integrations.capability.text',
  image: 'integrations.capability.image',
  document: 'integrations.capability.document',
  audio: 'integrations.capability.audio',
  voice: 'integrations.capability.voice',
  video: 'integrations.capability.video',
  template: 'integrations.capability.template',
  delivery_status: 'integrations.capability.deliveryStatus',
  read_status: 'integrations.capability.readStatus',
  media_download: 'integrations.capability.mediaDownload',
  typing: 'integrations.capability.typing',
}

function capabilitiesOf(channel: ChannelDefinition): CapabilityKey[] {
  return capabilityKeys.filter((key) => channel.capabilities[key])
}

const availabilityTone: Record<string, BadgeTone> = {
  available: 'success',
  awaiting_configuration: 'warning',
  awaiting_provider_access: 'info',
}

function availabilityLabel(channel: ChannelDefinition): string {
  switch (channel.availability) {
    case 'available':
      return t('integrations.availability.available')
    case 'awaiting_configuration':
      return t('integrations.availability.awaitingConfiguration')
    default:
      return t('integrations.availability.awaitingProviderAccess')
  }
}

function healthTone(health: ChannelHealth): BadgeTone {
  switch (health) {
    case 'healthy':
      return 'success'
    case 'degraded':
      return 'warning'
    case 'failing':
      return 'danger'
    default:
      return 'neutral'
  }
}

const summary = computed(() => {
  const connections = channels.value.flatMap((channel) => channel.connections)

  return {
    channels: channels.value.length,
    connected: connections.filter((connection) => connection.status === 'connected').length,
    awaiting: channels.value.filter(
      (channel) => channel.availability === 'awaiting_provider_access',
    ).length,
    failing: connections.filter((connection) => connection.health === 'failing').length,
  }
})

const storeOptions = computed(() => [
  { value: '', label: t('integrations.allStores') },
  ...stores.value.map((store) => ({ value: store.id, label: store.name })),
])

function storeName(connection: ChannelConnection): string {
  return connection.store?.name ?? t('integrations.allStores')
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const [channelResult, storeResult] = await Promise.all([
      fetchIntegrations(),
      fetchStores(),
    ])
    channels.value = channelResult
    stores.value = storeResult
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

/* ------------------------------------------------------------------- form */

const formOpen = ref(false)
const formChannel = ref<ChannelDefinition | null>(null)
const editing = ref<ChannelConnection | null>(null)
const formError = ref<string | null>(null)
const formFields = ref<Record<string, string[]>>({})
const saving = ref(false)
const formName = ref('')
const formStoreId = ref('')
const formCredentials = reactive<Record<string, string>>({})

const credentialFields = computed<CredentialField[]>(
  () => editing.value?.credential_fields ?? formChannel.value?.credential_fields ?? [],
)

function openConnect(channel: ChannelDefinition): void {
  editing.value = null
  formChannel.value = channel
  formName.value = channel.name
  formStoreId.value = ''
  formError.value = null
  formFields.value = {}
  for (const key of Object.keys(formCredentials)) delete formCredentials[key]
  formOpen.value = true
}

function openEdit(channel: ChannelDefinition, connection: ChannelConnection): void {
  editing.value = connection
  formChannel.value = channel
  formName.value = connection.name
  formStoreId.value = connection.store_id ? String(connection.store_id) : ''
  formError.value = null
  formFields.value = {}
  for (const key of Object.keys(formCredentials)) delete formCredentials[key]
  formOpen.value = true
}

async function save(): Promise<void> {
  if (!formChannel.value || saving.value) return

  formError.value = null
  formFields.value = {}

  if (formName.value.trim() === '') {
    formFields.value = { name: [t('validation.required')] }
    return
  }

  const credentials: Record<string, string> = {}
  for (const field of credentialFields.value) {
    const value = (formCredentials[field.key] ?? '').trim()
    if (value !== '') credentials[field.key] = value
  }

  saving.value = true

  const payload = {
    name: formName.value.trim(),
    store_id: formStoreId.value === '' ? null : Number(formStoreId.value),
    credentials,
  }

  try {
    if (editing.value) {
      await updateIntegration(editing.value.id, payload)
      toast.success(t('integrations.saved'))
    } else {
      await createIntegration({ ...payload, channel: formChannel.value.key })
      toast.success(t('integrations.saved'))
    }

    formOpen.value = false
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      formFields.value = caught.fields ?? {}
      formError.value = caught.message
    } else {
      formError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

/* ---------------------------------------------------------------- actions */

const busyId = ref<number | null>(null)
const pendingDisconnect = ref<ChannelConnection | null>(null)
const disconnecting = ref(false)

async function test(connection: ChannelConnection): Promise<void> {
  if (busyId.value !== null) return
  busyId.value = connection.id

  try {
    const result = await testIntegration(connection.id)
    if (result.health === 'failing') {
      toast.warning(result.error_message ?? t('integrations.error'))
    } else {
      toast.success(t('integrations.tested'))
    }
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

async function reconnect(connection: ChannelConnection): Promise<void> {
  if (busyId.value !== null) return
  busyId.value = connection.id

  try {
    await reconnectIntegration(connection.id)
    toast.success(t('integrations.reconnected'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    busyId.value = null
  }
}

async function confirmDisconnect(): Promise<void> {
  const connection = pendingDisconnect.value
  if (!connection || disconnecting.value) return

  disconnecting.value = true

  try {
    await deleteIntegration(connection.id)
    toast.success(t('integrations.disconnected'))
    pendingDisconnect.value = null
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    disconnecting.value = false
  }
}

async function copy(text: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(t('integrations.copied'))
  } catch {
    toast.warning(t('integrations.copyFailed'))
  }
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div>
    <PageHeader :title="t('integrations.title')" :description="t('integrations.subtitle')">
      <template #actions>
        <BaseButton variant="ghost" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('integrations.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="loadError" tone="danger" class="mt-4" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <BaseAlert tone="info" class="mt-4">
      {{ t('integrations.credentialsHint') }}
    </BaseAlert>

    <div v-if="loading" class="mt-4 space-y-3">
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
      <BaseSkeleton block height="h-16" />
    </div>

    <BaseEmptyState
      v-else-if="channels.length === 0"
      :icon="Link2Off"
      :title="t('integrations.emptyTitle')"
      :description="t('integrations.emptyBody')"
    />

    <template v-else>
      <div class="mt-4 flex flex-wrap gap-2">
        <BaseBadge tone="neutral">{{ t('integrations.connectionsCount', { count: summary.channels }) }}</BaseBadge>
        <BaseBadge tone="success" dot>{{ t('integrations.status.connected') }}: {{ summary.connected }}</BaseBadge>
        <BaseBadge v-if="summary.failing > 0" tone="danger" dot>
          {{ t('integrations.health.failing') }}: {{ summary.failing }}
        </BaseBadge>
        <BaseBadge v-if="summary.awaiting > 0" tone="info" dot>
          {{ t('integrations.availability.awaitingProviderAccess') }}: {{ summary.awaiting }}
        </BaseBadge>
      </div>

      <div class="mt-4 space-y-4">
        <article
          v-for="channel in channels"
          :key="channel.key"
          class="rounded-xl border border-line bg-surface p-5"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex min-w-0 items-start gap-3">
              <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-body font-semibold uppercase text-muted ring-1 ring-line">
                {{ channel.name.charAt(0) }}
              </span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <h2 class="text-h4 font-semibold text-ink">{{ channel.name }}</h2>
                  <BaseBadge :tone="availabilityTone[channel.availability] ?? 'neutral'" size="sm">
                    {{ availabilityLabel(channel) }}
                  </BaseBadge>
                </div>
                <p class="mt-0.5 font-mono text-caption text-subtle">{{ channel.provider }}</p>
                <p class="mt-1.5 max-w-2xl text-sm text-muted">{{ channel.notes }}</p>
              </div>
            </div>

            <BaseButton
              v-if="canManage && channel.availability !== 'awaiting_configuration'"
              :icon="Plus"
              size="sm"
              @click="openConnect(channel)"
            >
              {{ t('integrations.connect') }}
            </BaseButton>
          </div>

          <BaseAlert
            v-if="channel.availability === 'awaiting_provider_access'"
            tone="warning"
            class="mt-4"
            :title="t('integrations.awaitingAccessTitle')"
          >
            {{ t('integrations.awaitingAccessBody') }}
          </BaseAlert>

          <BaseAlert
            v-else-if="channel.availability === 'awaiting_configuration'"
            tone="info"
            class="mt-4"
            :title="t('integrations.awaitingConfigurationTitle')"
          >
            {{ t('integrations.awaitingConfigurationBody') }}
          </BaseAlert>

          <div class="mt-4">
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('integrations.capabilitiesTitle') }}
            </p>
            <div v-if="capabilitiesOf(channel).length > 0" class="mt-1.5 flex flex-wrap gap-1.5">
              <span
                v-for="capability in capabilitiesOf(channel)"
                :key="capability"
                class="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-muted"
              >
                {{ t(capabilityLabels[capability]) }}
              </span>
            </div>
            <p v-else class="mt-1 text-sm text-subtle">{{ t('integrations.noCapabilities') }}</p>
          </div>

          <div class="mt-5">
            <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('integrations.connectionsTitle') }}
            </p>

            <p v-if="channel.connections.length === 0" class="mt-2 text-sm text-muted">
              {{ t('integrations.noConnections') }}
            </p>

            <ul v-else class="mt-2 divide-y divide-line rounded-lg border border-line">
              <li
                v-for="connection in channel.connections"
                :key="connection.id"
                class="p-4"
              >
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <p class="text-sm font-semibold text-ink">{{ connection.name }}</p>
                      <BaseBadge :tone="statusTone(connection.status)" size="sm" dot>
                        {{ t(`integrations.status.${connection.status}`) }}
                      </BaseBadge>
                      <BaseBadge :tone="healthTone(connection.health)" size="sm">
                        {{ t(`integrations.health.${connection.health}`) }}
                      </BaseBadge>
                    </div>
                    <p class="mt-1 text-caption text-muted">
                      {{ storeName(connection) }}
                      <template v-if="connection.external_account_id">
                        · <span class="font-mono">{{ connection.external_account_id }}</span>
                      </template>
                    </p>
                    <p class="mt-1 text-caption text-subtle">
                      {{ t('integrations.lastChecked') }}:
                      {{ connection.last_health_check_at ?? t('integrations.neverChecked') }}
                    </p>
                    <p v-if="connection.error_message" class="mt-1.5 flex items-start gap-1.5 text-caption text-danger">
                      <AlertTriangle class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      <span>{{ connection.error_message }}</span>
                    </p>

                    <div v-if="connection.webhook_url" class="mt-2 flex flex-wrap items-center gap-2">
                      <span class="text-caption text-subtle">{{ t('integrations.webhook') }}:</span>
                      <code class="max-w-full truncate rounded bg-inset px-2 py-0.5 font-mono text-caption text-muted">
                        {{ connection.webhook_url }}
                      </code>
                      <button
                        type="button"
                        class="btn-icon size-7"
                        :aria-label="t('integrations.copy')"
                        @click="copy(connection.webhook_url)"
                      >
                        <Copy class="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div v-if="canManage" class="flex flex-wrap items-center gap-2">
                    <BaseButton
                      variant="ghost"
                      size="sm"
                      :icon="ShieldCheck"
                      :loading="busyId === connection.id"
                      @click="test(connection)"
                    >
                      {{ t('integrations.test') }}
                    </BaseButton>
                    <BaseButton
                      v-if="connection.status === 'disconnected' && connection.channel === 'whatsapp'"
                      variant="ghost"
                      size="sm"
                      :icon="RefreshCw"
                      :loading="busyId === connection.id"
                      @click="reconnect(connection)"
                    >
                      {{ t('integrations.reconnect') }}
                    </BaseButton>
                    <BaseButton
                      variant="ghost"
                      size="sm"
                      :icon="Pencil"
                      @click="openEdit(channel, connection)"
                    >
                      {{ t('action.edit') }}
                    </BaseButton>
                    <BaseButton
                      variant="ghost"
                      size="sm"
                      :icon="Link2Off"
                      @click="pendingDisconnect = connection"
                    >
                      {{ t('integrations.disconnect') }}
                    </BaseButton>
                  </div>
                </div>
              </li>
            </ul>
          </div>
        </article>
      </div>
    </template>

    <!-- Connect / edit -->
    <BaseModal
      :open="formOpen"
      :title="
        editing
          ? t('integrations.editConnection')
          : t('integrations.connectChannel', { channel: formChannel?.name ?? '' })
      "
      :description="formChannel?.notes"
      size="lg"
      @close="formOpen = false"
    >
      <form class="space-y-4" @submit.prevent="save">
        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <BaseInput
          v-model="formName"
          :label="t('integrations.name')"
          :placeholder="t('integrations.namePlaceholder')"
          :error="formFields.name?.[0]"
          required
        />

        <BaseSelect
          v-model="formStoreId"
          :label="t('integrations.store')"
          :hint="t('integrations.storeHint')"
          :options="storeOptions"
          :error="formFields.store_id?.[0]"
        />

        <fieldset v-if="credentialFields.length > 0" class="space-y-4">
          <legend class="text-sm font-semibold text-ink">
            {{ t('integrations.credentialsTitle') }}
          </legend>

          <BaseInput
            v-for="field in credentialFields"
            :key="field.key"
            v-model="formCredentials[field.key]"
            :label="field.label"
            :type="field.secret ? 'password' : 'text'"
            :placeholder="
              field.configured && field.secret
                ? t('integrations.secretPlaceholder')
                : field.help
            "
            :hint="`${field.help} — ${
              field.required ? t('integrations.required') : t('integrations.optional')
            }${field.configured ? ` · ${t('integrations.configured')}` : ''}`"
            :error="formFields[`credentials.${field.key}`]?.[0]"
            autocomplete="off"
          />
        </fieldset>
      </form>

      <template #footer>
        <BaseButton variant="ghost" @click="formOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton :loading="saving" @click="save">
          {{ t('integrations.save') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Disconnect confirmation -->
    <BaseModal
      :open="pendingDisconnect !== null"
      :title="t('integrations.disconnectTitle', { name: pendingDisconnect?.name ?? '' })"
      :description="t('integrations.disconnectBody')"
      size="sm"
      @close="pendingDisconnect = null"
    >
      <template #footer>
        <BaseButton variant="ghost" @click="pendingDisconnect = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="disconnecting" @click="confirmDisconnect">
          {{ t('integrations.disconnect') }}
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>
