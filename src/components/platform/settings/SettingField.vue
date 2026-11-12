<script setup lang="ts">
import { computed } from 'vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseCheckbox from '@/components/ui/BaseCheckbox.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import { useI18n } from '@/i18n'
import type { BadgeTone } from '@/components/ui/badgeTones'
import type { ConfigurationValue, PlatformSetting } from '@/types/settings'

/**
 * One configuration field, rendered from its server definition.
 *
 * The definition decides the control, so a value cannot be edited as one type
 * and saved as another. Secrets are special: the server sends only a configured
 * state and a last-four hint, and a blank input means "keep the stored secret"
 * rather than "replace it with an empty string".
 */

const props = withDefaults(
  defineProps<{
    setting: PlatformSetting
    modelValue: ConfigurationValue | undefined
    disabled?: boolean
    error?: string | null
    canClear?: boolean
  }>(),
  { disabled: false, error: null, canClear: false },
)

const emit = defineEmits<{
  'update:modelValue': [value: ConfigurationValue]
  clear: []
}>()

const { t, locale } = useI18n()

const isArabic = computed(() => locale.value === 'ar')

const label = computed(() =>
  isArabic.value ? props.setting.label_ar || props.setting.label : props.setting.label,
)

const description = computed(() =>
  isArabic.value
    ? props.setting.description_ar || props.setting.description
    : props.setting.description,
)

const sourceTone = computed<BadgeTone>(() => {
  if (props.setting.source === 'database') return 'brand'
  if (props.setting.source === 'environment') return 'info'

  return 'neutral'
})

const sourceLabel = computed(() => t(`platformSettings.source.${props.setting.source}`))

const stringValue = computed<string>(() => {
  const value = props.modelValue

  if (value === null || value === undefined) return ''
  if (Array.isArray(value)) return value.join(',')

  return String(value)
})

const selectedValues = computed<string[]>(() =>
  Array.isArray(props.modelValue)
    ? props.modelValue.map(String)
    : String(props.modelValue ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
)

const selectOptions = computed(() =>
  props.setting.options.map((option) => ({
    value: option,
    label: humanise(option),
  })),
)

const hint = computed(() => {
  const parts: string[] = []

  if (props.setting.env_key && props.setting.source !== 'database') {
    parts.push(t('platformSettings.envFallback', { key: props.setting.env_key }))
  }

  if (props.setting.default !== null && props.setting.default !== undefined) {
    parts.push(t('platformSettings.defaultValue', { value: formatDefault(props.setting.default) }))
  }

  return parts.join(' · ')
})

function humanise(value: string): string {
  return value.replace(/[_-]+/g, ' ').replace(/^\w/, (letter) => letter.toUpperCase())
}

function formatDefault(value: ConfigurationValue): string {
  if (typeof value === 'boolean') {
    return value ? t('common.yes') : t('common.no')
  }

  if (Array.isArray(value)) {
    return value.length === 0 ? t('common.none') : value.join(', ')
  }

  return value === null ? t('common.none') : String(value)
}

function updateString(value: string): void {
  emit('update:modelValue', value)
}

function toggleValue(option: string): void {
  const next = selectedValues.value.includes(option)
    ? selectedValues.value.filter((value) => value !== option)
    : [...selectedValues.value, option]

  emit('update:modelValue', next)
}
</script>

<template>
  <div class="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] sm:gap-8">
    <div class="min-w-0">
      <div class="flex flex-wrap items-center gap-2">
        <h3 class="text-sm font-semibold text-ink">{{ label }}</h3>
        <BaseBadge :tone="sourceTone" size="sm">{{ sourceLabel }}</BaseBadge>
        <BaseBadge v-if="setting.requires_restart" tone="warning" size="sm">
          {{ t('platformSettings.requiresRestart') }}
        </BaseBadge>
        <BaseBadge v-if="!setting.editable" tone="neutral" size="sm">
          {{ t('platformSettings.readOnly') }}
        </BaseBadge>
      </div>

      <p v-if="description" class="mt-1.5 max-w-prose text-small text-muted">
        {{ description }}
      </p>

      <p v-if="setting.is_secret" class="mt-2 text-small">
        <BaseBadge :tone="setting.configured ? 'success' : 'warning'" size="sm" dot>
          {{
            setting.configured
              ? t('platformSettings.secretConfigured')
              : t('platformSettings.secretMissing')
          }}
        </BaseBadge>
        <span v-if="setting.secret_hint" class="ms-2 font-mono text-caption text-muted">
          {{ t('platformSettings.secretHint', { hint: setting.secret_hint }) }}
        </span>
      </p>

      <p v-if="hint" class="mt-2 font-mono text-caption text-subtle">{{ hint }}</p>
    </div>

    <div class="min-w-0 sm:justify-self-end sm:w-full">
      <BaseSwitch
        v-if="setting.type === 'boolean'"
        :model-value="Boolean(modelValue)"
        :disabled="disabled || !setting.editable"
        :aria-label="label"
        @update:model-value="(value) => emit('update:modelValue', value)"
      />

      <BaseSelect
        v-else-if="setting.type === 'select'"
        :model-value="stringValue"
        :options="selectOptions"
        :disabled="disabled || !setting.editable"
        :error="error"
        :placeholder="t('platformSettings.chooseOption')"
        @update:model-value="updateString"
      />

      <div v-else-if="setting.type === 'multi_select'" class="space-y-2">
        <BaseCheckbox
          v-for="option in setting.options"
          :key="option"
          :model-value="selectedValues.includes(option)"
          :label="humanise(option)"
          :disabled="disabled || !setting.editable"
          @update:model-value="() => toggleValue(option)"
        />
        <p v-if="error" class="text-small text-danger-ink" role="alert">{{ error }}</p>
      </div>

      <BaseTextarea
        v-else-if="setting.type === 'text'"
        :model-value="stringValue"
        :disabled="disabled || !setting.editable"
        :error="error"
        :maxlength="setting.max_length ?? undefined"
        :rows="4"
        @update:model-value="updateString"
      />

      <BaseInput
        v-else
        :model-value="stringValue"
        :type="
          setting.type === 'secret'
            ? 'password'
            : setting.type === 'integer' || setting.type === 'decimal'
              ? 'number'
              : setting.type === 'email'
                ? 'email'
                : setting.type === 'url'
                  ? 'url'
                  : 'text'
        "
        :disabled="disabled || !setting.editable"
        :error="error"
        :min="setting.min ?? undefined"
        :max="setting.max ?? undefined"
        :step="setting.type === 'decimal' ? '0.01' : undefined"
        :autocomplete="setting.type === 'secret' ? 'new-password' : 'off'"
        :placeholder="
          setting.is_secret
            ? t('platformSettings.secretPlaceholder')
            : setting.type === 'url'
              ? 'https://'
              : undefined
        "
        @update:model-value="updateString"
      />

      <button
        v-if="canClear"
        type="button"
        class="mt-2 text-caption font-medium text-muted underline-offset-2 hover:text-ink hover:underline"
        @click="emit('clear')"
      >
        {{ t('platformSettings.clearOverride') }}
      </button>
    </div>
  </div>
</template>
