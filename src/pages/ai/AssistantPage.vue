<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Bot, MessageSquare, Plus } from '@/components/icons'
import AssistantComposer from '@/components/assistant/AssistantComposer.vue'
import AssistantConversationRail from '@/components/assistant/AssistantConversationRail.vue'
import AssistantMemoryPanel from '@/components/assistant/AssistantMemoryPanel.vue'
import AssistantMessageThread from '@/components/assistant/AssistantMessageThread.vue'
import AssistantStatusNote from '@/components/assistant/AssistantStatusNote.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import PageHeader from '@/components/ui/PageHeader.vue'
import { useAuth } from '@/composables/useAuth'
import { useMerchantStore } from '@/composables/useMerchantStore'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import { buildAssistantContextHint, isAssistantPath } from '@/lib/assistantContext'
import {
  createAssistantConversation,
  deleteAssistantConversation,
  fetchAssistantConversation,
  fetchAssistantConversations,
  fetchAssistantStatus,
  sendAssistantMessage,
  updateAssistantConversation,
} from '@/services/assistantService'
import type {
  AssistantConversation,
  AssistantMessage,
  AssistantScope,
  AssistantStatus,
  AssistantTurnResult,
} from '@/types/assistant'
import { formatDateTime } from '@/utils/format'

/**
 * The conversational assistant.
 *
 * One page serves both route tiers; the tier is a prop, never a query value.
 * That matters because the tier decides ownership and context: a merchant
 * thread is owned by (tenant, user), a platform thread by the operator alone,
 * and the client cannot move a thread between the two.
 *
 * Page context is a hint, not a claim. The `?from=` path is reduced to a module
 * and, only when the route carries the numeric id the API addresses, a record.
 * The server revalidates every field before it reaches the prompt.
 */
const props = defineProps<{ scope: AssistantScope }>()

const { t, locale } = useI18n()
const auth = useAuth()
const toast = useToast()
const route = useRoute()

const isPlatform = computed(() => props.scope === 'platform')
const canApprove = computed(() => auth.store.can('ai.approve'))

const {
  storeId: merchantStoreId,
  selectedId,
  storeOptions,
  canSwitch,
  load: loadStores,
} = useMerchantStore()

const storeId = computed(() => {
  if (isPlatform.value) return null
  const raw = merchantStoreId.value
  return raw ? Number(raw) : null
})

const pageSubtitle = computed(() =>
  isPlatform.value ? t('assistant.platformSubtitle') : t('assistant.subtitle'),
)

/* ----------------------------------------------------------------- status */

const status = ref<AssistantStatus | null>(null)
const statusLoading = ref(true)
const statusError = ref<string | null>(null)

const unavailable = computed(() => status.value !== null && status.value.available === false)

async function loadStatus(): Promise<void> {
  statusLoading.value = true
  statusError.value = null

  try {
    status.value = await fetchAssistantStatus(props.scope)
  } catch (caught) {
    statusError.value = messageForError(caught, 'assistant.status.error')
  } finally {
    statusLoading.value = false
  }
}

/* ---------------------------------------------------------- conversations */

const conversations = ref<AssistantConversation[]>([])
const conversationsLoading = ref(false)
const conversationsError = ref<string | null>(null)
const filter = ref<'active' | 'archived'>('active')
const creating = ref(false)

const activeId = ref<string | null>(null)
const conversation = ref<AssistantConversation | null>(null)
const messages = ref<AssistantMessage[]>([])
const detailLoading = ref(false)
const detailError = ref<string | null>(null)

const sending = ref(false)
const draft = ref('')
const composer = ref<InstanceType<typeof AssistantComposer> | null>(null)

async function loadConversations(): Promise<void> {
  conversationsLoading.value = true
  conversationsError.value = null

  try {
    const result = await fetchAssistantConversations(props.scope, {
      status: filter.value,
      per_page: 50,
    })
    conversations.value = result.data

    if (activeId.value === null && result.data.length > 0) {
      const first = result.data[0]
      if (first) await openConversation(first.id)
    }
  } catch (caught) {
    conversationsError.value = messageForError(caught, 'assistant.loadError')
  } finally {
    conversationsLoading.value = false
  }
}

async function openConversation(id: string): Promise<void> {
  activeId.value = id
  detailLoading.value = true
  detailError.value = null

  try {
    const detail = await fetchAssistantConversation(props.scope, id)
    conversation.value = detail
    messages.value = detail.messages ?? []
  } catch (caught) {
    detailError.value = messageForError(caught, 'assistant.loadConversationError')
  } finally {
    detailLoading.value = false
  }
}

async function startConversation(): Promise<void> {
  creating.value = true

  try {
    const created = await createAssistantConversation(props.scope, {
      locale: locale.value as 'en' | 'ar',
      ...(storeId.value ? { store_id: storeId.value } : {}),
    })

    filter.value = 'active'
    conversations.value = [created, ...conversations.value.filter((row) => row.id !== created.id)]
    activeId.value = created.id
    conversation.value = created
    messages.value = []
    draft.value = ''

    await nextTick()
    composer.value?.focus()
  } catch (caught) {
    toast.error(messageForError(caught, 'assistant.error.generic'))
  } finally {
    creating.value = false
  }
}

async function sendMessage(body: string): Promise<void> {
  const text = body.trim()
  if (text === '') {
    toast.warning(t('assistant.messageRequired'))
    return
  }

  sending.value = true

  try {
    let id = activeId.value

    if (!id) {
      const created = await createAssistantConversation(props.scope, {
        locale: locale.value as 'en' | 'ar',
        ...(storeId.value ? { store_id: storeId.value } : {}),
      })
      filter.value = 'active'
      conversations.value = [created, ...conversations.value.filter((row) => row.id !== created.id)]
      activeId.value = created.id
      conversation.value = created
      messages.value = []
      id = created.id
    }

    const hint = contextHint.value
    let result: AssistantTurnResult

    try {
      result = await sendAssistantMessage(props.scope, id, text, hint ?? undefined)
    } catch (caught) {
      // A context the server cannot verify is refused before any turn is
      // stored. Dropping the hint and retrying once is honest: the answer will
      // simply be less specific, and the user is told why.
      if (caught instanceof ApiError && caught.status === 422 && hint && hasContextError(caught)) {
        contextHidden.value = true
        toast.warning(t('assistant.context.remove'))
        result = await sendAssistantMessage(props.scope, id, text)
      } else {
        throw caught
      }
    }

    messages.value = [...messages.value, result.user_message, result.assistant_message]
    draft.value = ''

    const current = conversation.value
    if (current) {
      conversation.value = {
        ...current,
        title: current.title ?? text.slice(0, 120),
        message_count: current.message_count + 2,
        last_message_at: result.assistant_message.created_at ?? new Date().toISOString(),
      }
      replaceConversation(conversation.value)
    }

    await loadConversations()
  } catch (caught) {
    toast.error(messageForError(caught, 'assistant.error.generic'))

    // A provider failure is recorded as a failed assistant row. Re-reading the
    // thread is the only way to show that row without inventing a partial
    // answer in the browser.
    if (caught instanceof ApiError && caught.status >= 500 && activeId.value) {
      await openConversation(activeId.value)
    }
  } finally {
    sending.value = false
  }
}

function replaceConversation(next: AssistantConversation): void {
  const index = conversations.value.findIndex((row) => row.id === next.id)
  if (index >= 0) {
    conversations.value[index] = next
  }
}

/* ------------------------------------------------------- conversation edit */

const renameOpen = ref(false)
const renameTarget = ref<AssistantConversation | null>(null)
const renameTitle = ref('')
const renaming = ref(false)

const deleteTarget = ref<AssistantConversation | null>(null)
const deleting = ref(false)

function openRename(target: AssistantConversation): void {
  renameTarget.value = target
  renameTitle.value = target.title ?? ''
  renameOpen.value = true
}

async function submitRename(): Promise<void> {
  const target = renameTarget.value
  if (!target) return

  renaming.value = true

  try {
    const updated = await updateAssistantConversation(props.scope, target.id, {
      title: renameTitle.value.trim() || null,
    })
    replaceConversation(updated)
    if (conversation.value?.id === updated.id) conversation.value = updated
    toast.success(t('assistant.renamed'))
    renameOpen.value = false
  } catch (caught) {
    toast.error(messageForError(caught, 'assistant.error.generic'))
  } finally {
    renaming.value = false
  }
}

async function setConversationStatus(
  target: AssistantConversation,
  status: 'active' | 'archived',
): Promise<void> {
  try {
    const updated = await updateAssistantConversation(props.scope, target.id, { status })
    replaceConversation(updated)
    if (conversation.value?.id === updated.id) conversation.value = updated
    toast.success(status === 'archived' ? t('assistant.archivedToast') : t('assistant.restoredToast'))
    await loadConversations()
  } catch (caught) {
    toast.error(messageForError(caught, 'assistant.error.generic'))
  }
}

async function confirmDeleteConversation(): Promise<void> {
  const target = deleteTarget.value
  if (!target) return

  deleting.value = true

  try {
    await deleteAssistantConversation(props.scope, target.id)
    conversations.value = conversations.value.filter((row) => row.id !== target.id)

    if (activeId.value === target.id) {
      activeId.value = null
      conversation.value = null
      messages.value = []
      const next = conversations.value[0]
      if (next) await openConversation(next.id)
    }

    toast.success(t('assistant.deleted'))
    deleteTarget.value = null
  } catch (caught) {
    toast.error(messageForError(caught, 'assistant.error.generic'))
  } finally {
    deleting.value = false
  }
}

/* ---------------------------------------------------------------- context */

const contextHidden = ref(false)
const fromPath = computed(() => (typeof route.query.from === 'string' ? route.query.from : ''))

const contextHint = computed(() => {
  if (contextHidden.value) return null

  const path = fromPath.value
  if (!path || isAssistantPath(path)) return null

  return buildAssistantContextHint({
    scope: props.scope,
    path,
    locale: locale.value as 'en' | 'ar',
  })
})

function hasContextError(error: ApiError): boolean {
  const fields = error.fields ?? {}
  return Object.keys(fields).some((key) => key === 'context' || key.startsWith('context.'))
}

/* ------------------------------------------------------------ memory panel */

const memoryOpen = ref(false)
const historyOpen = ref(false)

function selectFromHistory(id: string): void {
  historyOpen.value = false
  void openConversation(id)
}

/* ------------------------------------------------------------------ boot */

onMounted(() => {
  void loadStatus()
  void loadConversations()

  if (!isPlatform.value) {
    void loadStores()
  }
})

watch(filter, () => {
  void loadConversations()
})

/* ----------------------------------------------------------------- errors */

function messageForError(caught: unknown, fallbackKey: Parameters<typeof t>[0]): string {
  if (caught instanceof ApiError) {
    if (caught.status === 429) return t('assistant.error.rateLimited')
    if (caught.status === 503) return t('assistant.error.unavailable')
    return caught.message || t(fallbackKey)
  }

  return t(fallbackKey)
}
</script>

<template>
  <div class="space-y-4">
    <PageHeader :title="t('assistant.title')" :description="pageSubtitle">
      <template #actions>
        <div v-if="!isPlatform && canSwitch" class="w-full sm:w-56">
          <BaseSelect
            v-model="selectedId"
            :label="t('assistant.store')"
            :options="[{ value: '', label: t('assistant.allStores') }, ...storeOptions]"
            :hint="t('assistant.storeScopeHint')"
          />
        </div>

        <BaseButton variant="secondary" @click="memoryOpen = true">
          <Bot class="size-4" aria-hidden="true" />
          {{ t('assistant.memory.open') }}
        </BaseButton>
      </template>
    </PageHeader>

    <AssistantStatusNote
      :status="status"
      :loading="statusLoading"
      :error="statusError"
      @retry="loadStatus"
    />

    <div class="grid min-h-0 gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div class="surface hidden min-h-0 overflow-hidden lg:flex">
        <AssistantConversationRail
          :conversations="conversations"
          :active-id="activeId"
          :loading="conversationsLoading"
          :error="conversationsError"
          :filter="filter"
          :creating="creating"
          @select="openConversation"
          @create="startConversation"
          @filter="filter = $event"
          @refresh="loadConversations"
          @rename="openRename"
          @archive="setConversationStatus($event, 'archived')"
          @restore="setConversationStatus($event, 'active')"
          @remove="deleteTarget = $event"
        />
      </div>

      <div class="surface flex h-[calc(100dvh-14rem)] min-h-[32rem] flex-col overflow-hidden">
        <div class="flex items-center justify-between gap-2 border-b border-line px-3 py-2 lg:hidden">
          <BaseButton size="sm" variant="secondary" @click="historyOpen = true">
            <MessageSquare class="size-4" aria-hidden="true" />
            {{ t('assistant.mobile.history') }}
          </BaseButton>
          <BaseButton size="sm" :loading="creating" @click="startConversation">
            <Plus v-if="!creating" class="size-4" aria-hidden="true" />
            {{ t('assistant.newConversation') }}
          </BaseButton>
        </div>

        <div
          v-if="conversation?.title"
          class="flex items-center justify-between gap-2 border-b border-line px-4 py-2"
        >
          <p class="truncate text-sm font-medium text-ink">{{ conversation.title }}</p>
          <p v-if="conversation.last_message_at" class="shrink-0 text-caption text-muted" :title="formatDateTime(conversation.last_message_at)">
            {{ formatDateTime(conversation.last_message_at) }}
          </p>
        </div>

        <AssistantMessageThread
          :conversation="conversation"
          :messages="messages"
          :loading="detailLoading"
          :sending="sending"
          :error="detailError"
          @retry="sendMessage"
          @refresh="activeId ? openConversation(activeId) : loadConversations()"
        />

        <AssistantComposer
          ref="composer"
          v-model="draft"
          :sending="sending"
          :disabled="statusLoading || unavailable"
          :context-hint="contextHint"
          @send="sendMessage"
          @dismiss-context="contextHidden = true"
        />
      </div>
    </div>

    <BaseModal
      :open="historyOpen"
      size="lg"
      :title="t('assistant.conversations')"
      @close="historyOpen = false"
    >
      <div class="h-[60dvh]">
        <AssistantConversationRail
          :conversations="conversations"
          :active-id="activeId"
          :loading="conversationsLoading"
          :error="conversationsError"
          :filter="filter"
          :creating="creating"
          @select="selectFromHistory"
          @create="startConversation"
          @filter="filter = $event"
          @refresh="loadConversations"
          @rename="openRename"
          @archive="setConversationStatus($event, 'archived')"
          @restore="setConversationStatus($event, 'active')"
          @remove="deleteTarget = $event"
        />
      </div>
    </BaseModal>

    <AssistantMemoryPanel
      :open="memoryOpen"
      :scope="scope"
      :store-id="storeId"
      :store-options="storeOptions"
      :can-approve="canApprove"
      @close="memoryOpen = false"
    />

    <BaseModal
      :open="renameOpen"
      :title="t('assistant.renameTitle')"
      @close="renameOpen = false"
    >
      <form class="space-y-4" @submit.prevent="submitRename">
        <label for="assistant-rename" class="block text-sm font-medium text-ink">
          {{ t('assistant.renameLabel') }}
        </label>
        <input
          id="assistant-rename"
          v-model="renameTitle"
          type="text"
          maxlength="160"
          :placeholder="t('assistant.renamePlaceholder')"
          class="block w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring"
        />
        <div class="flex items-center justify-end gap-2">
          <BaseButton type="button" variant="ghost" @click="renameOpen = false">
            {{ t('action.cancel') }}
          </BaseButton>
          <BaseButton type="submit" :loading="renaming">{{ t('action.save') }}</BaseButton>
        </div>
      </form>
    </BaseModal>

    <BaseModal
      :open="deleteTarget !== null"
      :title="t('assistant.deleteTitle')"
      @close="deleteTarget = null"
    >
      <div class="space-y-4">
        <p class="text-sm text-muted">{{ t('assistant.deleteBody') }}</p>
        <p v-if="deleteTarget" class="rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm text-ink" dir="auto">
          {{ deleteTarget.title || t('assistant.untitled') }}
        </p>
        <div class="flex items-center justify-end gap-2">
          <BaseButton variant="ghost" @click="deleteTarget = null">{{ t('action.cancel') }}</BaseButton>
          <BaseButton variant="danger" :loading="deleting" @click="confirmDeleteConversation">
            {{ t('action.delete') }}
          </BaseButton>
        </div>
      </div>
    </BaseModal>
  </div>
</template>
