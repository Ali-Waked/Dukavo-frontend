<script setup lang="ts">
import { computed, useId } from 'vue'
import { AlertCircle, CircleCheck } from '@/components/icons'

/**
 * Single-line text field with label, hint, success and error state.
 *
 * The error text is wired to the input through `aria-describedby` rather than
 * merely displayed next to it, so screen readers hear the reason a field is
 * rejected at the moment focus lands on it. Server-side 422 messages map
 * straight onto `error` by field name.
 *
 * `auth` opts into the roomier auth typography (16px input, 48px control,
 * 12px radius); every other screen keeps the dense application control.
 */

const props = withDefaults(
  defineProps<{
    modelValue?: string
    label?: string
    type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'date' | 'time' | 'datetime-local' | 'search'
    placeholder?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    /** Reserves one line under the field so an error never shifts the form. */
    reserveMessage?: boolean
    autocomplete?: string
    name?: string
    min?: string | number
    max?: string | number
    step?: string | number
    inputmode?: 'text' | 'email' | 'tel' | 'numeric' | 'decimal' | 'search' | 'url'
    /** Bidi override for emails, phone numbers and URLs. */
    fieldDir?: 'ltr' | 'rtl' | 'auto'
    /** Validated state; pairs with a token-coloured border. */
    success?: boolean
    /** Auth surfaces use 16px text, 48px height and a 12px radius. */
    auth?: boolean
    /** Used when a composite field supplies its own visible label. */
    ariaLabel?: string
  }>(),
  {
    modelValue: '',
    label: undefined,
    type: 'text',
    placeholder: undefined,
    hint: undefined,
    error: null,
    required: false,
    disabled: false,
    reserveMessage: false,
    autocomplete: undefined,
    name: undefined,
    min: undefined,
    max: undefined,
    step: undefined,
    inputmode: undefined,
    fieldDir: undefined,
    success: false,
    auth: false,
    ariaLabel: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [event: FocusEvent]
}>()

const id = useId()
const describedBy = computed(() => {
  if (props.error) return `${id}-error`
  if (props.hint) return `${id}-hint`
  return undefined
})
</script>

<template>
  <div class="space-y-1.5">
    <label v-if="label" :for="id" class="block text-sm font-medium text-ink">
      {{ label }}
      <span v-if="required" class="text-danger" aria-hidden="true">*</span>
    </label>

    <div class="relative">
      <span
        v-if="$slots.prefix"
        class="pointer-events-none absolute inset-y-0 start-0 flex items-center ps-3 text-muted"
        aria-hidden="true"
      >
        <slot name="prefix" />
      </span>

      <input
        :id="id"
        :type="type"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :required="required"
        :autocomplete="autocomplete"
        :inputmode="inputmode"
        :dir="fieldDir"
        :name="name"
        :min="min"
        :max="max"
        :step="step"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :aria-label="ariaLabel"
        class="block w-full border bg-surface text-ink outline-none transition placeholder:text-subtle disabled:cursor-not-allowed disabled:bg-inset disabled:text-subtle"
        :class="[
          auth
            ? 'min-h-12 rounded-xl px-3.5 py-3 text-base'
            : 'rounded-lg py-2 text-sm',
          error
            ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/25'
            : success
              ? 'border-success focus:border-success focus:ring-2 focus:ring-success/20'
              : 'border-line focus:border-brand focus:ring-2 focus:ring-brand-ring',
          $slots.prefix ? (auth ? 'ps-11' : 'ps-9') : '',
          $slots.suffix ? (auth ? 'pe-11' : 'pe-9') : '',
        ]"
        @input="emit('update:modelValue', ($event.target as HTMLInputElement).value)"
        @blur="emit('blur', $event)"
      />

      <span
        v-if="success && !$slots.suffix"
        class="pointer-events-none absolute inset-y-0 end-0 flex items-center pe-3.5 text-success-ink"
        aria-hidden="true"
      >
        <CircleCheck class="size-4" />
      </span>

      <div
        v-if="$slots.suffix"
        class="absolute inset-y-0 end-0 flex items-center"
        :class="auth ? 'pe-2' : 'pe-2.5'"
      >
        <slot name="suffix" />
      </div>
    </div>

    <p
      v-if="error"
      :id="`${id}-error`"
      class="flex items-start gap-1.5 text-small text-danger-ink"
      role="alert"
    >
      <AlertCircle class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>{{ error }}</span>
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-small text-muted">
      {{ hint }}
    </p>
    <p v-else-if="reserveMessage" class="min-h-5" aria-hidden="true" />
  </div>
</template>
