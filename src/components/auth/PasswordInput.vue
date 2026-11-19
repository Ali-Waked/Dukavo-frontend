<script setup lang="ts">
import { ref } from 'vue'
import { Eye, EyeOff } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseInput from '@/components/ui/BaseInput.vue'

/**
 * Password field with an accessible show/hide toggle.
 *
 * The toggle is a real button with a 44px hit area and a pressed state; the
 * underlying input keeps its autocomplete token so password managers still work.
 */

withDefaults(
  defineProps<{
    modelValue?: string
    label?: string
    placeholder?: string
    hint?: string
    error?: string | null
    autocomplete?: string
    name?: string
    required?: boolean
    success?: boolean
    reserveMessage?: boolean
  }>(),
  {
    modelValue: '',
    label: undefined,
    placeholder: undefined,
    hint: undefined,
    error: null,
    autocomplete: 'current-password',
    name: 'password',
    required: false,
    success: false,
    reserveMessage: false,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [event: FocusEvent]
}>()

const { t } = useI18n()
const visible = ref(false)
</script>

<template>
  <BaseInput
    :model-value="modelValue"
    :type="visible ? 'text' : 'password'"
    :label="label"
    :placeholder="placeholder"
    :hint="hint"
    :error="error"
    :autocomplete="autocomplete"
    :name="name"
    :required="required"
    :success="success"
    :reserve-message="reserveMessage"
    auth
    @update:model-value="emit('update:modelValue', $event)"
    @blur="emit('blur', $event)"
  >
    <template #suffix>
      <button
        type="button"
        class="grid size-11 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        :aria-label="visible ? t('auth.hidePassword') : t('auth.showPassword')"
        :aria-pressed="visible"
        @click="visible = !visible"
      >
        <EyeOff v-if="visible" class="size-4.5" aria-hidden="true" />
        <Eye v-else class="size-4.5" aria-hidden="true" />
      </button>
    </template>
  </BaseInput>
</template>
