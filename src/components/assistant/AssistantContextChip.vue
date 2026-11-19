<script setup lang="ts">
import { computed } from 'vue'
import { Sparkles, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { AssistantContextHint } from '@/types/assistant'

/**
 * The page hint attached to the next turn.
 *
 * It shows exactly what will be sent: a module, a path, maybe a record and the
 * language. It never shows a tenant, store or permission, because the client
 * does not send one. The server revalidates the hint before the prompt sees it.
 */
const props = defineProps<{
  hint: AssistantContextHint | null
  dismissible?: boolean
}>()

const emit = defineEmits<{ dismiss: [] }>()
const { t, tDynamic } = useI18n()

const moduleLabel = computed(() =>
  props.hint?.module ? tDynamic('nav.', props.hint.module) : t('assistant.context.title'),
)

const recordLabel = computed(() =>
  props.hint?.record_id ? t('assistant.context.record', { id: props.hint.record_id }) : null,
)
</script>

<template>
  <div
    v-if="hint"
    class="inline-flex max-w-full items-center gap-2 rounded-full border border-brand-soft-border bg-brand-soft px-3 py-1 text-small text-brand-ink"
  >
    <Sparkles class="size-4 shrink-0" aria-hidden="true" />
    <span class="truncate font-medium">{{ moduleLabel }}</span>
    <span v-if="recordLabel" class="truncate opacity-80">· {{ recordLabel }}</span>
    <span class="hidden truncate opacity-70 sm:inline" dir="ltr">· {{ hint.route }}</span>
    <button
      v-if="dismissible"
      type="button"
      class="ms-1 grid size-5 shrink-0 place-items-center rounded-full transition hover:bg-brand-soft-border/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      :aria-label="t('assistant.context.remove')"
      @click="emit('dismiss')"
    >
      <X class="size-3.5" aria-hidden="true" />
    </button>
  </div>
</template>
