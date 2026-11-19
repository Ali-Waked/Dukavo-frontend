<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { Bot, ExternalLink, LoaderCircle, MessageSquare, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import { useI18n } from '@/i18n'
import { formatDateTime, formatRelative } from '@/utils/format'
import type { AssistantMessage } from '@/types/assistant'

/**
 * The visible thread.
 *
 * A stored assistant message is either a complete answer or a recorded failure
 * with no body. A failed row is rendered as a failure with a retry action — it
 * is never shown as a partial answer, and it is never hidden, because hiding it
 * would make the user's own message look unanswered for no reason.
 */
const props = defineProps<{
  conversation: { id: string } | null
  messages: AssistantMessage[]
  loading: boolean
  sending: boolean
  error: string | null
}>()

const emit = defineEmits<{
  retry: [body: string]
  refresh: []
}>()

const { t } = useI18n()
const scroller = ref<HTMLElement | null>(null)

function scrollToBottom(): void {
  const element = scroller.value
  if (!element) return
  element.scrollTop = element.scrollHeight
}

watch(
  () => [props.messages.length, props.sending, props.conversation?.id],
  () => {
    void nextTick(scrollToBottom)
  },
  { flush: 'post' },
)

/** The most recent user question, which is what a failed answer retries. */
function retryBody(message: AssistantMessage): string | null {
  const index = props.messages.indexOf(message)
  for (let cursor = index - 1; cursor >= 0; cursor -= 1) {
    const candidate = props.messages[cursor]
    if (candidate && candidate.role === 'user') {
      return candidate.body
    }
  }
  return null
}
</script>

<template>
  <div ref="scroller" class="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6" aria-live="polite">
    <div class="mx-auto flex h-full max-w-3xl flex-col">
      <div v-if="loading" class="flex flex-1 items-center justify-center gap-2 text-sm text-muted">
        <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
        {{ t('assistant.loadingMessages') }}
      </div>

      <BaseAlert v-else-if="error" tone="danger" :title="t('assistant.loadConversationError')">
        <div class="flex flex-col items-start gap-2">
          <span>{{ error }}</span>
          <BaseButton size="sm" variant="secondary" @click="emit('refresh')">
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <div v-else-if="messages.length === 0" class="flex flex-1 items-center justify-center">
        <BaseEmptyState
          :icon="MessageSquare"
          :title="t('assistant.emptyConversationTitle')"
          :description="t('assistant.emptyConversationBody')"
        />
      </div>

      <div v-else class="space-y-5">
        <article
          v-for="message in messages"
          :key="message.id"
          class="flex gap-3"
          :class="message.role === 'user' ? 'flex-row-reverse' : ''"
        >
          <span
            class="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full"
            :class="message.role === 'user' ? 'bg-brand-700 text-white' : 'bg-surface-2 text-brand-ink ring-1 ring-line'"
            aria-hidden="true"
          >
            <Bot v-if="message.role === 'assistant'" class="size-4" />
            <span v-else class="text-caption font-semibold">{{ t('assistant.you').slice(0, 1) }}</span>
          </span>

          <div class="min-w-0 max-w-[min(42rem,85%)]" :class="message.role === 'user' ? 'text-end' : ''">
            <p class="mb-1 text-caption font-medium text-muted">
              {{ message.role === 'user' ? t('assistant.you') : t('assistant.assistantName') }}
              <span v-if="message.created_at" class="font-normal" :title="formatDateTime(message.created_at)">
                · {{ formatRelative(message.created_at) }}
              </span>
            </p>

            <div
              v-if="message.status === 'failed'"
              class="rounded-xl border border-danger-border bg-danger-soft px-4 py-3 text-start text-sm text-danger-ink"
            >
              <p class="font-medium">{{ t('assistant.failedAnswer') }}</p>
              <BaseButton
                v-if="retryBody(message)"
                size="sm"
                variant="secondary"
                class="mt-2"
                :disabled="sending"
                @click="emit('retry', retryBody(message) as string)"
              >
                <RefreshCw class="size-4" aria-hidden="true" />
                {{ t('assistant.retry') }}
              </BaseButton>
            </div>

            <div
              v-else
              class="whitespace-pre-wrap break-words rounded-xl border px-4 py-3 text-start text-sm"
              :class="
                message.role === 'user'
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-line bg-surface text-ink'
              "
              dir="auto"
            >
              {{ message.body }}
            </div>

            <div v-if="message.citations.length > 0" class="mt-2 space-y-1 text-start">
              <p class="text-caption font-medium text-muted">{{ t('assistant.citations') }}</p>
              <ul class="space-y-1">
                <li v-for="citation in message.citations" :key="`${citation.type}:${citation.key}`">
                  <a
                    :href="citation.url"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="inline-flex items-center gap-1 text-small text-brand-ink underline-offset-2 hover:underline"
                  >
                    {{ citation.title }}
                    <ExternalLink class="size-3.5" aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </article>

        <div v-if="sending" class="flex items-center gap-3">
          <span class="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-brand-ink ring-1 ring-line" aria-hidden="true">
            <Bot class="size-4" />
          </span>
          <span class="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
            <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
            {{ t('assistant.sending') }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
