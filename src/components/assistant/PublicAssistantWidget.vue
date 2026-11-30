<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Bot, LifeBuoy, MessageCircle, Plus, Sparkles, X } from '@/components/icons'
import AssistantComposer from '@/components/assistant/AssistantComposer.vue'
import AssistantMessageThread from '@/components/assistant/AssistantMessageThread.vue'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import {
  forgetPublicAssistantThread,
  readActivePublicAssistantThread,
  readPublicAssistantThreadSessions,
  rememberActivePublicAssistantThread,
  rememberPublicAssistantThread,
  tokenForPublicAssistantThread,
  type PublicAssistantThreadSession,
} from '@/lib/publicAssistantSession'
import {
  createPublicAssistantConversation,
  fetchPublicAssistantConversation,
  fetchPublicAssistantStatus,
  sendPublicAssistantMessage,
  setPublicAssistantToken,
} from '@/services/assistantService'
import type {
  AssistantMessage,
  PublicAssistantConversation,
  PublicAssistantStatus,
} from '@/types/assistant'

/**
 * The anonymous assistant on the marketing site.
 *
 * One instance is mounted at the application root and gated by route metadata,
 * so navigating between public pages keeps the thread and entering an auth or
 * workspace layout removes the widget entirely. It has no context hint: a guest
 * cannot ask about a workspace they do not own.
 */
const route = useRoute()
const { t, locale } = useI18n()

const visible = computed(() => route.meta.publicAssistant === true)
const open = ref(false)

const status = ref<PublicAssistantStatus | null>(null)
const statusLoading = ref(true)
const statusError = ref<string | null>(null)
const configuration = computed(() => status.value?.configuration ?? null)
const available = computed(() => status.value?.available === true && configuration.value !== null)
const displayName = computed(() => configuration.value?.display_name ?? t('assistant.title'))

const icon = computed(() => {
  switch (configuration.value?.icon) {
    case 'Sparkles':
      return Sparkles
    case 'MessageCircle':
      return MessageCircle
    case 'LifeBuoy':
      return LifeBuoy
    default:
      return Bot
  }
})

const threads = ref<PublicAssistantThreadSession[]>([])
const activeId = ref<string | null>(null)
const conversation = ref<PublicAssistantConversation | null>(null)
const messages = ref<AssistantMessage[]>([])
const detailLoading = ref(false)
const threadError = ref<string | null>(null)
const sending = ref(false)
const draft = ref('')
const composer = ref<InstanceType<typeof AssistantComposer> | null>(null)

async function loadStatus(): Promise<void> {
  statusLoading.value = true
  statusError.value = null

  try {
    status.value = await fetchPublicAssistantStatus()
  } catch (caught) {
    status.value = null
    statusError.value = errorText(caught, 'publicAssistant.statusError')
  } finally {
    statusLoading.value = false
  }
}

watch(
  visible,
  (next) => {
    if (next && status.value === null && statusError.value === null) {
      void loadStatus()
    }
  },
  { immediate: true },
)

watch(locale, () => {
  if (visible.value) {
    void loadStatus()
  }
})

function selectThread(detail: PublicAssistantConversation, token: string | null): void {
  activeId.value = detail.id
  conversation.value = detail
  messages.value = detail.messages ?? []
  detailLoading.value = false
  threadError.value = null

  if (token) {
    setPublicAssistantToken(token)
    rememberActivePublicAssistantThread(detail.id)
  }
}

async function openThread(id: string, token?: string | null): Promise<void> {
  const resolved = token ?? tokenForPublicAssistantThread(id)

  if (!resolved) {
    forgetPublicAssistantThread(id)
    await loadThreads()

    return
  }

  detailLoading.value = true
  threadError.value = null

  try {
    const detail = await fetchPublicAssistantConversation(id, resolved)
    selectThread(detail, resolved)
  } catch (caught) {
    detailLoading.value = false
    threadError.value = errorText(caught, 'assistant.loadConversationError')

    if (caught instanceof ApiError && caught.status === 404) {
      forgetPublicAssistantThread(id)
      activeId.value = null
      conversation.value = null
      messages.value = []
    }
  }
}

/** Restore recent threads from their per-thread tokens, dropping expired ones. */
async function loadThreads(): Promise<void> {
  if (status.value === null || !available.value) {
    return
  }

  const restored: Array<{ detail: PublicAssistantConversation; token: string }> = []

  for (const session of readPublicAssistantThreadSessions()) {
    try {
      const detail = await fetchPublicAssistantConversation(session.id, session.token)
      restored.push({ detail, token: session.token })
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 404) {
        forgetPublicAssistantThread(session.id)
      }
    }
  }

  restored.sort((a, b) => {
    const left = a.detail.last_message_at ?? a.detail.created_at ?? ''
    const right = b.detail.last_message_at ?? b.detail.created_at ?? ''

    return right.localeCompare(left)
  })

  threads.value = restored.map((entry) => ({ id: entry.detail.id, token: entry.token }))

  const remembered = readActivePublicAssistantThread()
  const target = restored.find((entry) => entry.detail.id === remembered) ?? restored[0]

  if (target) {
    selectThread(target.detail, target.token)
  } else {
    activeId.value = null
    conversation.value = null
    messages.value = []
    rememberActivePublicAssistantThread(null)
  }
}

async function toggle(): Promise<void> {
  open.value = !open.value

  if (!open.value) {
    return
  }

  if (status.value === null && statusError.value === null) {
    await loadStatus()
  }

  if (available.value) {
    await loadThreads()
  }
}

async function startNewConversation(): Promise<void> {
  activeId.value = null
  conversation.value = null
  messages.value = []
  draft.value = ''
  threadError.value = null
  rememberActivePublicAssistantThread(null)
  setPublicAssistantToken(null)

  await nextTick()
  composer.value?.focus()
}

async function send(body: string, retry = false): Promise<void> {
  const text = body.trim()
  const maxLength = configuration.value?.max_message_chars ?? 2000

  if (text === '' || sending.value) {
    return
  }

  if (text.length > maxLength) {
    threadError.value = t('publicAssistant.tooLong', { max: maxLength })

    return
  }

  sending.value = true
  threadError.value = null

  try {
    let id = activeId.value
    let token = id ? tokenForPublicAssistantThread(id) : null

    if (!id) {
      const created = await createPublicAssistantConversation({
        locale: locale.value === 'ar' ? 'ar' : 'en',
      })
      id = created.conversation.id
      token = created.token
      rememberPublicAssistantThread(id, token)
      rememberActivePublicAssistantThread(id)
      conversation.value = created.conversation
      activeId.value = id
    }

    if (!token) {
      throw new ApiError('Missing public assistant session token.', 404)
    }

    setPublicAssistantToken(token)
    const result = await sendPublicAssistantMessage(id, text, token)

    if (retry) {
      await openThread(id, token)
    } else {
      messages.value = [...messages.value, result.user_message, result.assistant_message]

      const current = conversation.value
      if (current) {
        conversation.value = {
          ...current,
          title: current.title ?? text.slice(0, 120),
          message_count: current.message_count + 2,
          last_message_at: result.assistant_message.created_at ?? new Date().toISOString(),
        }
      }
    }

    draft.value = ''
    await nextTick()
    composer.value?.focus()
  } catch (caught) {
    threadError.value = errorText(caught, 'publicAssistant.error')

    if (caught instanceof ApiError && caught.status === 404 && activeId.value) {
      forgetPublicAssistantThread(activeId.value)
      activeId.value = null
      conversation.value = null
      messages.value = []
    }
  } finally {
    sending.value = false
  }
}

function retry(body: string): void {
  void send(body, true)
}

function errorText(
  caught: unknown,
  fallback: 'assistant.loadConversationError' | 'publicAssistant.error' | 'publicAssistant.statusError',
): string {
  if (caught instanceof ApiError) {
    if (caught.status === 429) {
      return t('assistant.error.rateLimited')
    }

    if (caught.status === 503) {
      return t('assistant.error.unavailable')
    }

    return caught.message || t(fallback)
  }

  return t(fallback)
}
</script>

<template>
  <div v-if="visible" class="pointer-events-none fixed inset-0 z-40" style="padding-bottom: env(safe-area-inset-bottom, 0px)">
    <button
      type="button"
      class="pointer-events-auto fixed end-5 grid size-12 place-items-center rounded-full bg-brand-700 text-white shadow-lg transition hover:bg-brand-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      style="bottom: max(1.25rem, env(safe-area-inset-bottom, 0px))"
      :aria-label="t('publicAssistant.launcher', { name: displayName })"
      :aria-expanded="open"
      @click="toggle"
    >
      <X v-if="open" class="size-5" aria-hidden="true" />
      <component :is="icon" v-else class="size-5" aria-hidden="true" />
    </button>

    <section
      v-if="open"
      class="pointer-events-auto fixed end-4 flex h-[min(34rem,calc(100dvh-6rem))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:end-5"
      style="bottom: max(5.5rem, calc(env(safe-area-inset-bottom, 0px) + 4.5rem))"
      role="dialog"
      :aria-label="displayName"
    >
      <header class="flex shrink-0 items-start justify-between gap-3 border-b border-line px-4 py-3">
        <div class="flex min-w-0 items-center gap-3">
          <span class="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-ink" aria-hidden="true">
            <component :is="icon" class="size-4" />
          </span>
          <div class="min-w-0">
            <h2 class="truncate text-sm font-semibold text-ink">{{ displayName }}</h2>
            <p class="truncate text-caption text-muted">{{ configuration?.description || '' }}</p>
          </div>
        </div>
        <button
          type="button"
          class="grid size-8 shrink-0 place-items-center rounded-lg text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
          :aria-label="t('publicAssistant.close')"
          @click="open = false"
        >
          <X class="size-4" aria-hidden="true" />
        </button>
      </header>

      <div v-if="statusLoading" class="flex flex-1 items-center justify-center p-6 text-sm text-muted">
        {{ t('state.loading') }}
      </div>
      <div v-else-if="statusError" class="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p class="text-sm text-muted">{{ statusError }}</p>
        <button type="button" class="rounded-full border border-line px-4 py-2 text-caption text-ink hover:bg-surface-2" @click="loadStatus">
          {{ t('action.retry') }}
        </button>
      </div>
      <div v-else-if="!available" class="flex flex-1 items-center justify-center p-6 text-center text-sm text-muted">
        {{ t('publicAssistant.statusError') }}
      </div>
      <template v-else>
        <div v-if="threads.length > 0" class="flex shrink-0 items-center gap-2 overflow-x-auto border-b border-line px-3 py-2">
          <button
            v-for="thread in threads"
            :key="thread.id"
            type="button"
            class="shrink-0 rounded-full px-3 py-1 text-caption transition"
            :class="thread.id === activeId ? 'bg-brand-soft text-brand-ink' : 'bg-surface-2 text-muted hover:text-ink'"
            :aria-current="thread.id === activeId ? 'true' : undefined"
            @click="openThread(thread.id, thread.token)"
          >
            {{ t('assistant.untitled') }}
          </button>
          <button
            type="button"
            class="inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1 text-caption text-brand-ink transition hover:bg-brand-soft"
            @click="startNewConversation"
          >
            <Plus class="size-3.5" aria-hidden="true" />
            {{ t('publicAssistant.newConversation') }}
          </button>
        </div>

        <div class="flex min-h-0 flex-1 flex-col">
          <AssistantMessageThread
            v-if="messages.length > 0 || detailLoading || threadError"
            :conversation="conversation"
            :messages="messages"
            :loading="detailLoading"
            :sending="sending"
            :error="threadError"
            @retry="retry"
            @refresh="loadThreads"
          />

          <div v-else class="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-5">
            <p class="whitespace-pre-wrap text-sm text-ink">{{ configuration?.welcome_message }}</p>
            <p class="mt-2 text-caption text-muted">{{ t('publicAssistant.scopeNote') }}</p>

            <div v-if="configuration?.suggested_questions?.length" class="mt-5 space-y-2">
              <p class="text-caption font-medium text-muted">{{ t('publicAssistant.suggestedQuestions') }}</p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="question in configuration.suggested_questions"
                  :key="question.key"
                  type="button"
                  class="rounded-full border border-line bg-surface px-3 py-1.5 text-start text-caption text-ink transition hover:border-brand hover:bg-brand-soft disabled:opacity-50"
                  :disabled="sending"
                  @click="send(question.label)"
                >
                  {{ question.label }}
                </button>
              </div>
            </div>
          </div>
        </div>

        <AssistantComposer
          ref="composer"
          v-model="draft"
          input-id="public-assistant-message"
          :max-length="configuration?.max_message_chars ?? 2000"
          :hint="t('publicAssistant.composerHint')"
          :sending="sending"
          @send="send"
        />
      </template>
    </section>
  </div>
</template>

