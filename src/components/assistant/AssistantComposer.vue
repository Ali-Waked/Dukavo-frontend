<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Send } from '@/components/icons'
import BaseButton from '@/components/ui/BaseButton.vue'
import AssistantContextChip from '@/components/assistant/AssistantContextChip.vue'
import { useI18n } from '@/i18n'
import type { AssistantContextHint } from '@/types/assistant'

/**
 * One turn's input.
 *
 * Enter sends and Shift+Enter adds a line, which is what a chat user expects;
 * an input that only sends on a button click turns a conversation into a form.
 * The composer is disabled only when the server says the assistant is
 * unavailable — never merely because a conversation does not exist yet, since
 * sending can create one.
 */
const props = withDefaults(
  defineProps<{
    modelValue: string
    sending?: boolean
    disabled?: boolean
    contextHint?: AssistantContextHint | null
    /** Allows a second composer on a page to own a unique label/input pair. */
    inputId?: string
    /** The guest surface uses the server's smaller public limit. */
    maxLength?: number
    /** Overrides the workspace shortcut hint on public surfaces. */
    hint?: string | null
  }>(),
  { sending: false, disabled: false, contextHint: null, inputId: 'assistant-message', maxLength: 4000, hint: null },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  send: [value: string]
  dismissContext: []
}>()

const { t } = useI18n()
const input = ref<HTMLTextAreaElement | null>(null)

const canSend = computed(() => props.modelValue.trim().length > 0 && !props.sending && !props.disabled)

function submit(): void {
  if (!canSend.value) return
  emit('send', props.modelValue.trim())
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}

async function focus(): Promise<void> {
  await nextTick()
  input.value?.focus()
}

defineExpose({ focus })
</script>

<template>
  <div class="shrink-0 border-t border-line bg-surface px-3 py-3 sm:px-5">
    <div class="mx-auto max-w-3xl space-y-2">
      <AssistantContextChip
        v-if="contextHint"
        :hint="contextHint"
        dismissible
        @dismiss="emit('dismissContext')"
      />

      <div class="flex items-end gap-2">
        <label :for="inputId" class="sr-only">{{ t('assistant.composerPlaceholder') }}</label>
        <textarea
          :id="inputId"
          ref="input"
          :value="modelValue"
          rows="2"
          :maxlength="maxLength"
          :disabled="disabled || sending"
          :placeholder="t('assistant.composerPlaceholder')"
          class="block max-h-40 min-h-[3.25rem] w-full resize-y rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring disabled:cursor-not-allowed disabled:bg-inset disabled:text-subtle"
          @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
          @keydown="onKeydown"
        />
        <BaseButton :disabled="!canSend" :loading="sending" @click="submit">
          <Send v-if="!sending" class="size-4" aria-hidden="true" />
          {{ t('assistant.send') }}
        </BaseButton>
      </div>

      <p class="text-caption text-muted">{{ hint ?? t('assistant.composerHint') }}</p>
    </div>
  </div>
</template>
