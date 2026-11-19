<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CircleCheck,
  CircleMinus,
  MailCheck,
  Pencil,
  RefreshCw,
  Send,
  ServerCrash,
  Sparkles,
  Trash2,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import { useI18n } from '@/i18n'
import {
  driverLabel,
  infrastructureAlertTone,
  infrastructureTone,
  labelList,
  verificationChecks,
  visibleHistoryMetadata,
} from '@/lib/platformInfrastructure'
import type {
  InfrastructureCatalogEntry,
  InfrastructureKind,
  InfrastructureNamedOption,
  InfrastructurePermissions,
  InfrastructureProvider,
  InfrastructureTestResult,
} from '@/types/infrastructure'
import type { BadgeTone } from '@/components/ui/badgeTones'
import { formatDateTime } from '@/utils/format'

/**
 * One registered adapter, with its last recorded health.
 *
 * Only hints for configured secrets are rendered — never a value. Live probes
 * and deletions stay in the page's local state and are confirmed by the user.
 */

const props = defineProps<{
  provider: InfrastructureProvider
  kind: InfrastructureKind
  entry: InfrastructureCatalogEntry | null
  options: InfrastructureNamedOption[]
  permissions: InfrastructurePermissions
  result: InfrastructureTestResult | null
  testing: boolean
  busy: boolean
}>()

const emit = defineEmits<{
  edit: []
  toggle: []
  makeDefault: []
  test: []
  testEmail: [recipient: string]
  delete: []
  clearResult: []
}>()

const { t, locale } = useI18n()

const confirmOpen = ref(false)
const recipient = ref('')

const source = computed(() => props.provider)
const healthTone = computed<BadgeTone>(() => infrastructureTone(props.provider.health?.tone))
const healthLabel = computed(() => props.provider.health?.label || props.provider.health?.state || '—')
const selections = computed(() =>
  props.kind === 'email'
    ? ('purposes' in source.value ? source.value.purposes : [])
    : ('categories' in source.value ? source.value.categories : []),
)
const selectionLabels = computed(() => labelList(selections.value, props.options, locale.value))
const settingsPairs = computed(() => visibleHistoryMetadata(source.value.settings))
const metadataPairs = computed(() => visibleHistoryMetadata(props.result?.metadata ?? null))
const checks = computed(() => verificationChecks(props.result))
const secretKeys = computed(() => Object.keys(source.value.secrets ?? {}))

function sendTestEmail(): void {
  const value = recipient.value.trim()
  if (!value || props.testing) return

  emit('testEmail', value)
  recipient.value = ''
}

function verificationLabel(key: 'upload' | 'read' | 'delete'): string {
  if (key === 'upload') return t('infrastructure.verification.upload')
  if (key === 'read') return t('infrastructure.verification.read')

  return t('infrastructure.verification.delete')
}

function confirmDelete(): void {
  confirmOpen.value = false
  emit('delete')
}
</script>

<template>
  <BaseCard class="flex flex-col">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <h2 class="text-body font-semibold text-ink">{{ provider.name }}</h2>
          <BaseBadge v-if="provider.is_default" tone="brand" size="sm">
            {{ t('infrastructure.defaultBadge') }}
          </BaseBadge>
          <BaseBadge :tone="provider.enabled ? 'success' : 'neutral'" size="sm" dot>
            {{ provider.enabled ? t('infrastructure.enabledBadge') : t('infrastructure.disabledBadge') }}
          </BaseBadge>
          <BaseBadge :tone="provider.configured ? 'success' : 'warning'" size="sm">
            {{ provider.configured ? t('infrastructure.configuredBadge') : t('infrastructure.unconfiguredBadge') }}
          </BaseBadge>
        </div>
        <p class="mt-1 text-small text-muted">
          {{ driverLabel(entry, provider.driver, locale) }}
          <span class="font-mono text-caption text-subtle">· {{ provider.driver }}</span>
        </p>
      </div>
      <BaseBadge :tone="healthTone" size="sm" dot>{{ healthLabel }}</BaseBadge>
    </div>

    <div v-if="selectionLabels.length > 0" class="mt-3 flex flex-wrap gap-1.5">
      <BaseBadge v-for="label in selectionLabels" :key="label" tone="neutral" size="sm">
        {{ label }}
      </BaseBadge>
    </div>
    <p v-else class="mt-3 text-small text-subtle">
      {{ kind === 'email' ? t('infrastructure.noPurposes') : t('infrastructure.noCategories') }}
    </p>

    <dl v-if="settingsPairs.length > 0" class="mt-3 grid gap-1 text-caption">
      <div v-for="[key, value] in settingsPairs" :key="key" class="flex justify-between gap-3">
        <dt class="text-subtle capitalize">{{ key }}</dt>
        <dd class="max-w-[55%] truncate text-muted" :title="value">{{ value }}</dd>
      </div>
    </dl>

    <div v-if="secretKeys.length > 0" class="mt-3 flex flex-wrap gap-1.5">
      <BaseBadge
        v-for="key in secretKeys"
        :key="key"
        :tone="provider.secrets[key]?.configured ? 'success' : 'warning'"
        size="sm"
      >
        {{ t('infrastructure.fieldLabel', { field: key }) }} ·
        {{ provider.secrets[key]?.configured
          ? (provider.secrets[key]?.hint || t('infrastructure.secretConfigured'))
          : t('infrastructure.secretMissing') }}
      </BaseBadge>
    </div>

    <p class="mt-3 text-caption text-subtle">
      <template v-if="provider.health?.checked_at">
        {{ t('infrastructure.lastChecked', { when: formatDateTime(provider.health.checked_at) }) }}
      </template>
      <template v-else>{{ t('infrastructure.neverChecked') }}</template>
      <span v-if="provider.health?.failure_count" class="ms-2">
        · {{ t('infrastructure.failures', { count: provider.health.failure_count }) }}
      </span>
    </p>

    <BaseAlert
      v-if="result"
      class="mt-4"
      :tone="infrastructureAlertTone(result.tone)"
      :title="result.label || t('infrastructure.testResult')"
      dismissible
      @dismiss="emit('clearResult')"
    >
      {{ result.summary || t('infrastructure.noResult') }}
      <div v-if="checks.length > 0" class="mt-2 flex flex-wrap gap-1.5">
        <BaseBadge v-for="check in checks" :key="check.key" :tone="check.passed ? 'success' : 'danger'" size="sm" dot>
          {{ verificationLabel(check.key) }} ·
          {{ check.passed ? t('infrastructure.verification.passed') : t('infrastructure.verification.failed') }}
        </BaseBadge>
      </div>
      <dl v-if="metadataPairs.length > 0" class="mt-2 grid gap-1 text-caption">
        <div v-for="[key, value] in metadataPairs" :key="key" class="flex justify-between gap-3">
          <dt class="capitalize opacity-70">{{ key }}</dt>
          <dd class="truncate">{{ value }}</dd>
        </div>
      </dl>
    </BaseAlert>

    <div v-if="kind === 'email' && permissions.test && result" class="mt-3">
      <div class="flex flex-wrap items-end gap-2">
        <div class="min-w-0 flex-1">
          <BaseInput
            v-model="recipient"
            type="email"
            :label="t('infrastructure.recipient')"
            :placeholder="t('infrastructure.recipientPlaceholder')"
            :hint="t('infrastructure.testEmailHint')"
          />
        </div>
        <BaseButton
          variant="secondary"
          :disabled="!recipient.trim()"
          :loading="testing"
          @click="sendTestEmail"
        >
          <Send class="size-4" aria-hidden="true" />
          {{ t('infrastructure.sendTest') }}
        </BaseButton>
      </div>
    </div>

    <div class="mt-auto flex flex-wrap gap-2 pt-4">
      <BaseButton v-if="permissions.update" size="sm" variant="secondary" :disabled="busy" @click="emit('edit')">
        <Pencil class="size-4" aria-hidden="true" />
        {{ t('action.edit') }}
      </BaseButton>
      <BaseButton
        v-if="permissions.update"
        size="sm"
        variant="secondary"
        :loading="busy"
        :disabled="testing"
        @click="emit('toggle')"
      >
        <CircleCheck v-if="provider.enabled" class="size-4" aria-hidden="true" />
        <CircleMinus v-else class="size-4" aria-hidden="true" />
        {{ provider.enabled ? t('infrastructure.disable') : t('infrastructure.enable') }}
      </BaseButton>
      <BaseButton
        v-if="permissions.update && !provider.is_default"
        size="sm"
        variant="secondary"
        :disabled="busy || testing"
        @click="emit('makeDefault')"
      >
        <Sparkles class="size-4" aria-hidden="true" />
        {{ t('infrastructure.makeDefault') }}
      </BaseButton>
      <BaseButton
        v-if="permissions.test"
        size="sm"
        variant="secondary"
        :loading="testing"
        :disabled="busy"
        @click="emit('test')"
      >
        <RefreshCw class="size-4" aria-hidden="true" />
        {{ kind === 'email' ? t('infrastructure.testConnection') : t('infrastructure.verifyStorage') }}
      </BaseButton>
      <BaseButton
        v-if="permissions.test && kind === 'email' && !result"
        size="sm"
        variant="ghost"
        :disabled="busy || testing"
        @click="emit('test')"
      >
        <MailCheck class="size-4" aria-hidden="true" />
        {{ t('infrastructure.testEmailShort') }}
      </BaseButton>
      <BaseButton
        v-if="permissions.update"
        size="sm"
        variant="danger"
        :disabled="busy || testing"
        @click="confirmOpen = true"
      >
        <Trash2 class="size-4" aria-hidden="true" />
        {{ t('action.delete') }}
      </BaseButton>
    </div>

    <BaseModal
      :open="confirmOpen"
      :title="t('infrastructure.deleteTitle')"
      size="sm"
      @close="confirmOpen = false"
    >
      <p class="text-body text-muted">
        {{ t('infrastructure.deleteBody', { name: provider.name }) }}
      </p>
      <template #footer>
        <BaseButton variant="ghost" @click="confirmOpen = false">{{ t('action.cancel') }}</BaseButton>
        <BaseButton variant="danger" :loading="busy" @click="confirmDelete">
          <ServerCrash class="size-4" aria-hidden="true" />
          {{ t('infrastructure.confirmDelete') }}
        </BaseButton>
      </template>
    </BaseModal>
  </BaseCard>
</template>
