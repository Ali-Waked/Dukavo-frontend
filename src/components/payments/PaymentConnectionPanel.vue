<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  CreditCard,
  ExternalLink,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import {
  createPaymentConnection,
  fetchPaymentConnections,
  revokePaymentConnection,
  updatePaymentConnection,
  verifyPaymentConnection,
} from '@/services/paymentService'
import type {
  ConnectionProvider,
  PaymentConnection,
  PaymentConnectionPayload,
  PaymentConnectionStatus,
} from '@/types/payments'
import { formatDateTime } from '@/utils/format'

/**
 * Merchant provider connections.
 *
 * A saved key is not a working key: the provider is asked to verify it before
 * the connection becomes active. Secrets are write-only and never come back
 * from the API, so editing a connection always means re-entering its key.
 */
const props = defineProps<{ storeId: number | string; canManage: boolean }>()

const { t } = useI18n()
const toast = useToast()

const connections = ref<PaymentConnection[]>([])
const providers = ref<ConnectionProvider[]>([])
const loading = ref(true)
const loadError = ref<string | null>(null)
const saving = ref(false)
const verifyingId = ref<number | null>(null)
const formOpen = ref(false)
const editing = ref<PaymentConnection | null>(null)
const pendingRevoke = ref<PaymentConnection | null>(null)
const revoking = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string[]>>({})

const form = reactive({
  provider_code: '',
  environment: 'sandbox' as 'sandbox' | 'live',
  secret_key: '',
  public_key: '',
  webhook_secret: '',
  merchant_reference: '',
})

const providerOptions = computed(() =>
  providers.value.map((provider) => ({ value: provider.code, label: provider.name })),
)

const selectedProvider = computed(
  () => providers.value.find((provider) => provider.code === form.provider_code) ?? null,
)

const selectedCoverage = computed(() => {
  const provider = selectedProvider.value
  if (!provider) return null
  return provider.countries.find((country) => country.matches_store_country) ?? null
})

const environmentOptions = computed(() => [
  { value: 'sandbox', label: t('payments.environment.sandbox') },
  { value: 'live', label: t('payments.environment.live') },
])

const STATUS_TONE: Record<PaymentConnectionStatus, 'success' | 'warning' | 'neutral' | 'danger'> = {
  active: 'success',
  pending: 'warning',
  disabled: 'neutral',
  revoked: 'danger',
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function errorFor(field: string): string | null {
  return fieldErrors.value[field]?.[0] ?? null
}

async function load(): Promise<void> {
  loading.value = true
  loadError.value = null

  try {
    const result = await fetchPaymentConnections(props.storeId)
    connections.value = result.connections
    providers.value = result.providers

    if (form.provider_code === '' && result.providers[0]) {
      form.provider_code = result.providers[0].code
    }
  } catch (caught) {
    loadError.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

function openCreate(): void {
  editing.value = null
  form.provider_code = providers.value[0]?.code ?? ''
  form.environment = 'sandbox'
  form.secret_key = ''
  form.public_key = ''
  form.webhook_secret = ''
  form.merchant_reference = ''
  formError.value = null
  fieldErrors.value = {}
  formOpen.value = true
}

function openEdit(connection: PaymentConnection): void {
  editing.value = connection
  form.provider_code = connection.provider.code ?? providers.value[0]?.code ?? ''
  form.environment = connection.environment
  form.secret_key = ''
  form.public_key = ''
  form.webhook_secret = ''
  form.merchant_reference = connection.merchant_reference ?? ''
  formError.value = null
  fieldErrors.value = {}
  formOpen.value = true
}

async function save(): Promise<void> {
  if (saving.value) return

  formError.value = null
  fieldErrors.value = {}

  if (form.provider_code.trim() === '') {
    formError.value = t('payments.connection.providerRequired')
    return
  }

  if (form.secret_key.trim() === '') {
    fieldErrors.value = { 'credentials.secret_key': [t('payments.connection.secretRequired')] }
    return
  }

  const payload: PaymentConnectionPayload = {
    provider_code: form.provider_code,
    environment: form.environment,
    credentials: {
      secret_key: form.secret_key.trim(),
      public_key: form.public_key.trim() || null,
    },
    webhook_secret: form.webhook_secret.trim() || null,
    merchant_reference: form.merchant_reference.trim() || null,
  }

  saving.value = true

  try {
    if (editing.value) {
      await updatePaymentConnection(props.storeId, editing.value.id, payload)
      toast.success(t('payments.connection.updated'))
    } else {
      await createPaymentConnection(props.storeId, payload)
      toast.success(t('payments.connection.created'))
    }

    formOpen.value = false
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.status === 422) {
      fieldErrors.value = caught.fields ?? {}
      formError.value = caught.message
    } else {
      formError.value = errorMessage(caught)
    }
  } finally {
    saving.value = false
  }
}

async function verify(connection: PaymentConnection): Promise<void> {
  if (verifyingId.value !== null) return

  verifyingId.value = connection.id

  try {
    const result = await verifyPaymentConnection(props.storeId, connection.id)
    toast.success(
      result.status === 'active'
        ? t('payments.connection.verified')
        : t('payments.connection.verificationFailed'),
    )
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    verifyingId.value = null
  }
}

async function revoke(): Promise<void> {
  if (!pendingRevoke.value || revoking.value) return

  revoking.value = true

  try {
    await revokePaymentConnection(props.storeId, pendingRevoke.value.id)
    pendingRevoke.value = null
    toast.success(t('payments.connection.revoked'))
    await load()
  } catch (caught) {
    toast.error(errorMessage(caught))
  } finally {
    revoking.value = false
  }
}

onMounted(load)
</script>

<template>
  <section class="surface space-y-4 p-5">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-h4 font-semibold text-ink">{{ t('payments.connection.title') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('payments.connection.subtitle') }}</p>
      </div>

      <BaseButton v-if="canManage" :icon="Plus" size="sm" @click="openCreate">
        {{ t('payments.connection.add') }}
      </BaseButton>
    </div>

    <BaseAlert v-if="loadError" tone="danger" dismissible @dismiss="loadError = null">
      {{ loadError }}
    </BaseAlert>

    <div v-if="loading" class="space-y-3">
      <BaseSkeleton block height="h-20" />
      <BaseSkeleton block height="h-20" />
    </div>

    <BaseEmptyState
      v-else-if="connections.length === 0"
      :icon="KeyRound"
      :title="t('payments.connection.emptyTitle')"
      :description="t('payments.connection.emptyBody')"
    />

    <ul v-else class="space-y-3">
      <li
        v-for="connection in connections"
        :key="connection.id"
        class="rounded-lg border border-line bg-surface-2/40 p-4"
      >
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="flex min-w-0 items-start gap-3">
            <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink">
              <CreditCard class="size-5" aria-hidden="true" />
            </span>
            <div class="min-w-0">
              <p class="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                {{ connection.provider.name ?? t('payments.connection.unknownProvider') }}
                <BaseBadge :tone="STATUS_TONE[connection.status]" dot>
                  {{ connection.status_label }}
                </BaseBadge>
                <BaseBadge tone="neutral">{{ connection.environment }}</BaseBadge>
              </p>
              <p class="mt-1 text-caption text-muted">
                {{ t('payments.connection.keyState') }}:
                <span :class="connection.has_credentials ? 'text-success-ink' : 'text-danger-ink'">
                  {{ connection.has_credentials ? t('payments.connection.keyStored') : t('payments.connection.keyMissing') }}
                </span>
                ·
                {{ t('payments.connection.webhookState') }}:
                <span :class="connection.has_webhook_secret ? 'text-success-ink' : 'text-danger-ink'">
                  {{ connection.has_webhook_secret ? t('payments.connection.webhookStored') : t('payments.connection.webhookMissing') }}
                </span>
              </p>
              <p class="mt-1 text-caption text-muted">
                <template v-if="connection.last_verified_at">
                  {{ t('payments.connection.lastVerified', { date: formatDateTime(connection.last_verified_at) }) }}
                </template>
                <template v-else>{{ t('payments.connection.neverVerified') }}</template>
              </p>
              <p v-if="connection.last_error" class="mt-1 text-caption text-danger-ink">
                {{ connection.last_error }}
              </p>
            </div>
          </div>

          <div v-if="canManage" class="flex flex-wrap gap-2">
            <BaseButton
              variant="secondary"
              size="sm"
              :icon="RefreshCw"
              :loading="verifyingId === connection.id"
              :disabled="verifyingId !== null"
              @click="verify(connection)"
            >
              {{ t('payments.connection.verify') }}
            </BaseButton>
            <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="openEdit(connection)">
              {{ t('action.edit') }}
            </BaseButton>
            <BaseButton
              variant="ghost"
              size="sm"
              :icon="Trash2"
              @click="pendingRevoke = connection"
            >
              {{ t('payments.connection.revoke') }}
            </BaseButton>
          </div>
        </div>
      </li>
    </ul>

    <!-- Create / edit -->
    <BaseModal
      :open="formOpen"
      :title="editing ? t('payments.connection.editTitle') : t('payments.connection.addTitle')"
      :description="t('payments.connection.formHint')"
      size="lg"
      @close="formOpen = false"
    >
      <div class="space-y-4">
        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect
            v-model="form.provider_code"
            :label="t('payments.connection.provider')"
            :options="providerOptions"
            :disabled="editing !== null"
            :error="errorFor('provider_code')"
            required
          />

          <BaseSelect
            v-model="form.environment"
            :label="t('payments.connection.environment')"
            :options="environmentOptions"
            :error="errorFor('environment')"
            required
          />
        </div>

        <div v-if="selectedProvider" class="rounded-lg border border-line bg-surface-2 p-3 text-caption text-muted">
          <p class="font-medium text-ink">{{ selectedProvider.name }}</p>
          <p v-if="selectedCoverage" class="mt-1">
            {{ t('payments.connection.storeCoverage', {
              country: selectedCoverage.country_code,
              currency: selectedCoverage.settlement_currency,
              onboarding: selectedCoverage.merchant_onboarding
                ? t('payments.connection.onboardingOpen')
                : t('payments.connection.onboardingClosed'),
            }) }}
          </p>
          <p v-else class="mt-1 text-danger-ink">{{ t('payments.connection.noStoreCoverage') }}</p>
          <a
            v-if="selectedProvider.docs_url"
            :href="selectedProvider.docs_url"
            target="_blank"
            rel="noopener noreferrer"
            class="mt-2 inline-flex items-center gap-1 text-brand-ink hover:underline"
          >
            {{ t('payments.connection.docs') }}
            <ExternalLink class="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <BaseInput
          v-model="form.secret_key"
          type="password"
          :label="t('payments.connection.secretKey')"
          :hint="t('payments.connection.secretKeyHint')"
          :error="errorFor('credentials.secret_key')"
          autocomplete="off"
          required
        />

        <div class="grid gap-4 sm:grid-cols-2">
          <BaseInput
            v-model="form.public_key"
            :label="t('payments.connection.publicKey')"
            :hint="t('payments.connection.publicKeyHint')"
            :error="errorFor('credentials.public_key')"
            autocomplete="off"
          />

          <BaseInput
            v-model="form.webhook_secret"
            type="password"
            :label="t('payments.connection.webhookSecret')"
            :hint="t('payments.connection.webhookSecretHint')"
            :error="errorFor('webhook_secret')"
            autocomplete="off"
          />
        </div>

        <BaseInput
          v-model="form.merchant_reference"
          :label="t('payments.connection.merchantReference')"
          :hint="t('payments.connection.merchantReferenceHint')"
          :error="errorFor('merchant_reference')"
        />

        <p class="flex items-start gap-2 rounded-lg bg-surface-2 p-3 text-caption text-muted">
          <ShieldCheck class="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
          {{ t('payments.connection.securityNote') }}
        </p>
      </div>

      <template #footer>
        <BaseButton variant="secondary" :disabled="saving" @click="formOpen = false">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton :loading="saving" :disabled="saving" @click="save">
          {{ t('payments.connection.saveAndVerify') }}
        </BaseButton>
      </template>
    </BaseModal>

    <!-- Revoke confirmation -->
    <BaseModal
      :open="pendingRevoke !== null"
      :title="t('payments.connection.revokeTitle')"
      size="sm"
      @close="pendingRevoke = null"
    >
      <p class="text-sm text-muted">
        {{ t('payments.connection.revokeBody', { provider: pendingRevoke?.provider.name ?? '' }) }}
      </p>
      <template #footer>
        <BaseButton variant="secondary" :disabled="revoking" @click="pendingRevoke = null">
          {{ t('action.cancel') }}
        </BaseButton>
        <BaseButton variant="danger" :loading="revoking" :disabled="revoking" @click="revoke">
          {{ t('payments.connection.revoke') }}
        </BaseButton>
      </template>
    </BaseModal>
  </section>
</template>
