<script setup lang="ts">
import { ArrowLeft, ArrowRight } from '@/components/icons'
import BaseButton from '@/components/ui/BaseButton.vue'

/**
 * The single action row for every auth form.
 *
 * Inside a form it submits through the `form` attribute, which keeps the Enter
 * key working and lets the row become a sticky, safe-area-aware bar on mobile.
 * Outside a form it emits `submit` instead (used by success states).
 * The primary button is the screen's single lime (`accent`) action.
 */

const props = withDefaults(
  defineProps<{
    primaryLabel: string
    loadingLabel?: string
    loading?: boolean
    disabled?: boolean
    formId?: string
    backLabel?: string
  }>(),
  {
    loadingLabel: undefined,
    loading: false,
    disabled: false,
    formId: undefined,
    backLabel: undefined,
  },
)

const emit = defineEmits<{ back: []; submit: [] }>()
</script>

<template>
  <div class="auth-actions">
    <div class="mx-auto flex w-full max-w-[30rem] items-center justify-between gap-3">
      <BaseButton
        v-if="backLabel"
        type="button"
        variant="ghost"
        size="lg"
        :disabled="loading"
        @click="emit('back')"
      >
        <ArrowLeft class="size-4 rtl:-scale-x-100" aria-hidden="true" />
        {{ backLabel }}
      </BaseButton>
      <span v-else />

      <!-- The form's one primary action: lime with dark-teal text (v4). -->
      <BaseButton
        variant="accent"
        size="lg"
        :type="formId ? 'submit' : 'button'"
        :form="formId"
        :loading="loading"
        :disabled="disabled"
        class="min-w-9.5"
        @click="formId ? undefined : emit('submit')"
      >
        {{ loading && loadingLabel ? loadingLabel : primaryLabel }}
        <ArrowRight v-if="!loading" class="size-4 rtl:-scale-x-100" aria-hidden="true" />
      </BaseButton>
    </div>
  </div>
</template>
