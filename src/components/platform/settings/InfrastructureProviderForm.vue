<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { KeyRound, Plus } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import { useI18n } from '@/i18n'
import {
  buildProviderPayload,
  driverLabel,
  localisedField,
  localisedOption,
} from '@/lib/platformInfrastructure'
import type {
  InfrastructureCatalogEntry,
  InfrastructureConfigValues,
  InfrastructureKind,
  InfrastructureNamedOption,
  InfrastructurePermissions,
  InfrastructureProvider,
  InfrastructureProviderPayload,
} from '@/types/infrastructure'

/**
 * Write-only provider form.
 *
 * The adapter's field list comes from the server catalogue — no adapter is
 * offered unless its driver is implemented there. Secret inputs start blank:
 * a blank value is omitted from the payload, which means "keep what is stored".
 * Form state lives here only and is dropped when the dialog closes.
 */

const props = defineProps<{
  open: boolean
  kind: InfrastructureKind
  entries: InfrastructureCatalogEntry[]
  options: InfrastructureNamedOption[]
  provider: InfrastructureProvider | null
  permissions: InfrastructurePermissions
  saving: boolean
  error: string | null
}>()

const emit = defineEmits<{
  close: []
  save: [payload: InfrastructureProviderPayload]
}>()

const { t, locale } = useI18n()

const name = ref('')
const driver = ref('')
const enabled = ref(true)
const isDefault = ref(false)
const selections = ref<string[]>([])
const values = ref<InfrastructureConfigValues>({})
const validationError = ref<string | null>(null)

const selectedEntry = computed(
  () => props.entries.find((entry) => entry.driver === driver.value) ?? null,
)
const fields = computed(() => selectedEntry.value?.credentials ?? [])
const settingsFields = computed(() => selectedEntry.value?.settings ?? [])
const driverOptions = computed(() =>
  props.entries.map((entry) => ({
    value: entry.driver,
    label: driverLabel(entry, entry.driver, locale.value),
  })),
)
const selectionLabel = computed(() =>
  props.kind === 'email' ? t('infrastructure.purposes') : t('infrastructure.categories'),
)

function reset(): void {
  name.value = ''
  driver.value = props.entries[0]?.driver ?? ''
  enabled.value = true
  isDefault.value = false
  selections.value = []
  values.value = {}
  validationError.value = null
}

function initialise(): void {
  reset()

  if (!props.provider) return

  name.value = props.provider.name
  driver.value = props.provider.driver
  enabled.value = props.provider.enabled
  isDefault.value = props.provider.is_default
  selections.value = [...(
    'purposes' in props.provider ? props.provider.purposes : props.provider.categories
  )]

  for (const [key, value] of Object.entries(props.provider.settings ?? {})) {
    if (value === null || value === undefined || typeof value === 'object') continue
    values.value[key] = String(value)
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) initialise()
    else reset()
  },
  { immediate: true },
)

function isSelected(value: string): boolean {
  return selections.value.includes(value)
}

function setSelected(value: string, checked: boolean): void {
  selections.value = checked
    ? [...selections.value, value]
    : selections.value.filter((item) => item !== value)
}

function hintFor(field: (typeof fields.value)[number]): string {
  const parts = [field.help]
  if (field.secret) parts.push(t('infrastructure.secretHint'))

  return parts.filter(Boolean).join(' · ')
}

function secretNote(key: string): string | null {
  const state = props.provider?.secrets?.[key]
  if (!state) return null
  if (!state.configured) return t('infrastructure.secretMissing')

  return state.hint
    ? t('infrastructure.secretKnown', { hint: state.hint })
    : t('infrastructure.secretConfigured')
}

function onSave(): void {
  if (!props.permissions.update || props.saving) return

  if (!name.value.trim()) {
    validationError.value = t('infrastructure.nameRequired')
    return
  }

  validationError.value = null

  emit('save', buildProviderPayload({
    kind: props.kind,
    name: name.value,
    driver: driver.value,
    enabled: enabled.value,
    isDefault: isDefault.value,
    selections: selections.value,
    values: values.value,
    entry: selectedEntry.value,
  }))

  // The emitted payload is the only copy of a newly typed secret. Clear it as
  // soon as the request is handed off; the server-side hint remains visible.
  for (const field of [...fields.value, ...settingsFields.value]) {
    if (field.secret) delete values.value[field.key]
  }
}

const title = computed(() =>
  props.provider
    ? t(props.kind === 'email' ? 'infrastructure.editEmail' : 'infrastructure.editStorage')
    : t(props.kind === 'email' ? 'infrastructure.addEmail' : 'infrastructure.addStorage'),
)
</script>

<template>
  <BaseModal
    :open="open"
    :title="title"
    :description="t('infrastructure.writeOnlyDescription')"
    size="lg"
    @close="emit('close')"
  >
    <div class="space-y-6">
      <BaseAlert v-if="error || validationError" tone="danger" :title="t('error.title')">
        {{ validationError || error }}
      </BaseAlert>

      <div class="grid gap-4 sm:grid-cols-2">
        <BaseInput
          v-model="name"
          :label="t('infrastructure.name')"
          :placeholder="t('infrastructure.namePlaceholder')"
          :error="validationError && !name.trim() ? validationError : null"
          required
        />
        <BaseSelect
          v-if="!provider"
          v-model="driver"
          :label="t('infrastructure.driver')"
          :hint="t('infrastructure.driverHint')"
          :options="driverOptions"
          required
        />
        <div v-else>
          <p class="text-sm font-medium text-ink">{{ t('infrastructure.driver') }}</p>
          <p class="mt-2 rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-ink">
            {{ driverLabel(entries.find((entry) => entry.driver === driver), driver, locale) }}
          </p>
          <p class="mt-1 text-small text-muted">{{ t('infrastructure.driverLocked') }}</p>
        </div>
      </div>

      <div class="space-y-3 rounded-lg border border-line p-4">
        <BaseSwitch v-model="enabled" :label="t('infrastructure.enabled')" />
        <BaseSwitch
          v-model="isDefault"
          :label="t('infrastructure.default')"
          :hint="t('infrastructure.defaultHint')"
        />
      </div>

      <div v-if="options.length > 0">
        <p class="text-sm font-medium text-ink">{{ selectionLabel }}</p>
        <div class="mt-2 grid gap-2 sm:grid-cols-2">
          <BaseCheckbox
            v-for="option in options"
            :key="option.value"
            :model-value="isSelected(option.value)"
            :label="localisedOption(option, locale)"
            @update:model-value="setSelected(option.value, $event)"
          />
        </div>
      </div>

      <div v-if="fields.length > 0" class="space-y-3">
        <h3 class="flex items-center gap-2 text-sm font-semibold text-ink">
          <KeyRound class="size-4 text-muted" aria-hidden="true" />
          {{ t('infrastructure.credentials') }}
        </h3>
        <BaseInput
          v-for="field in fields"
          :key="field.key"
          v-model="values[field.key]"
          :type="field.secret ? 'password' : field.type === 'number' ? 'number' : 'text'"
          :label="localisedField(field, locale)"
          :hint="hintFor(field)"
          :placeholder="field.secret ? '' : field.placeholder"
          :required="field.required && !field.secret"
          autocomplete="off"
        />
        <p v-for="key in Object.keys(provider?.secrets ?? {})" :key="`hint-${key}`" class="text-caption text-subtle">
          {{ t('infrastructure.fieldLabel', { field: key }) }}: {{ secretNote(key) || t('infrastructure.secretMissing') }}
        </p>
      </div>

      <div v-if="settingsFields.length > 0" class="space-y-3">
        <h3 class="text-sm font-semibold text-ink">{{ t('infrastructure.settings') }}</h3>
        <BaseInput
          v-for="field in settingsFields"
          :key="field.key"
          v-model="values[field.key]"
          :type="field.secret ? 'password' : field.type === 'number' ? 'number' : 'text'"
          :label="localisedField(field, locale)"
          :hint="hintFor(field)"
          :placeholder="field.secret ? '' : field.placeholder"
          :required="field.required && !field.secret"
          autocomplete="off"
        />
      </div>

      <BaseAlert v-if="fields.length === 0 && settingsFields.length === 0" tone="info">
        {{ t('infrastructure.noFields') }}
      </BaseAlert>
    </div>

    <template #footer>
      <BaseButton variant="ghost" @click="emit('close')">
        {{ t('action.cancel') }}
      </BaseButton>
      <BaseButton
        :disabled="!permissions.update"
        :loading="saving"
        @click="onSave"
      >
        <Plus v-if="!provider" class="size-4" aria-hidden="true" />
        {{ t('infrastructure.save') }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
