<script setup lang="ts">
import { computed } from 'vue'
import {
  Archive,
  ArchiveRestore,
  LoaderCircle,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import { useI18n } from '@/i18n'
import { formatRelative } from '@/utils/format'
import type { AssistantConversation } from '@/types/assistant'

/**
 * The thread list.
 *
 * A thread belongs to the signed-in person, so this list never mixes people.
 * Active and archived are separate views because archiving is a convenience,
 * not a deletion: an archived thread is still readable and still expires on its
 * retention date.
 */
const props = defineProps<{
  conversations: AssistantConversation[]
  activeId: string | null
  loading: boolean
  error: string | null
  filter: 'active' | 'archived'
  creating?: boolean
}>()

const emit = defineEmits<{
  select: [id: string]
  create: []
  filter: [value: 'active' | 'archived']
  refresh: []
  rename: [conversation: AssistantConversation]
  archive: [conversation: AssistantConversation]
  restore: [conversation: AssistantConversation]
  remove: [conversation: AssistantConversation]
}>()

const { t } = useI18n()

const emptyTitle = computed(() =>
  props.filter === 'archived' ? t('assistant.noArchived') : t('assistant.noConversations'),
)
const emptyDescription = computed(() =>
  props.filter === 'archived' ? t('assistant.noArchivedHint') : t('assistant.noConversationsHint'),
)
</script>

<template>
  <aside class="flex h-full min-h-0 flex-col" aria-labelledby="assistant-conversations-heading">
    <div class="flex items-center justify-between gap-2 border-b border-line px-3 py-3">
      <h2 id="assistant-conversations-heading" class="truncate text-h4 font-semibold text-ink">
        {{ t('assistant.conversations') }}
      </h2>
      <BaseButton size="sm" :loading="creating" @click="emit('create')">
        <Plus v-if="!creating" class="size-4" aria-hidden="true" />
        {{ t('assistant.newConversation') }}
      </BaseButton>
    </div>

    <div class="flex items-center gap-1 border-b border-line px-2 py-2" role="tablist" :aria-label="t('assistant.conversations')">
      <button
        v-for="option in (['active', 'archived'] as const)"
        :key="option"
        type="button"
        role="tab"
        :aria-selected="filter === option"
        class="flex-1 rounded-md px-2.5 py-1.5 text-small font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        :class="filter === option ? 'bg-surface-2 text-ink' : 'text-muted hover:bg-surface-2 hover:text-ink'"
        @click="emit('filter', option)"
      >
        {{ option === 'active' ? t('assistant.active') : t('assistant.archived') }}
      </button>
      <button
        type="button"
        class="btn-icon size-8 shrink-0"
        :aria-label="t('action.refresh')"
        :disabled="loading"
        @click="emit('refresh')"
      >
        <RefreshCw class="size-4" :class="loading ? 'animate-spin' : ''" aria-hidden="true" />
      </button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto p-2">
      <div v-if="loading && conversations.length === 0" class="flex items-center justify-center gap-2 px-3 py-10 text-sm text-muted">
        <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
        {{ t('common.loading') }}
      </div>

      <BaseAlert v-else-if="error" tone="danger" :title="t('assistant.loadError')">
        <div class="flex flex-col items-start gap-2">
          <span>{{ error }}</span>
          <BaseButton size="sm" variant="secondary" @click="emit('refresh')">
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <BaseEmptyState
        v-else-if="conversations.length === 0"
        compact
        :icon="MessageSquare"
        :title="emptyTitle"
        :description="emptyDescription"
      />

      <ul v-else class="space-y-1">
        <li v-for="conversation in conversations" :key="conversation.id">
          <div
            class="group flex items-start gap-1 rounded-lg border border-transparent transition hover:bg-surface-2"
            :class="activeId === conversation.id ? 'border-line bg-surface-2' : ''"
          >
            <button
              type="button"
              class="min-w-0 flex-1 rounded-lg px-2.5 py-2 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              :aria-current="activeId === conversation.id ? 'true' : undefined"
              @click="emit('select', conversation.id)"
            >
              <span class="flex items-center gap-1.5">
                <span class="truncate text-sm font-medium text-ink">
                  {{ conversation.title || t('assistant.untitled') }}
                </span>
                <span
                  v-if="conversation.store_id"
                  class="shrink-0 rounded-full border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted"
                >
                  {{ t('assistant.store') }}
                </span>
              </span>
              <span class="mt-0.5 flex items-center gap-1.5 text-caption text-muted">
                <span>{{ t('assistant.messageCount', { count: conversation.message_count }) }}</span>
                <span v-if="conversation.last_message_at" aria-hidden="true">·</span>
                <span v-if="conversation.last_message_at" class="truncate">
                  {{ formatRelative(conversation.last_message_at) }}
                </span>
              </span>
            </button>

            <BaseDropdown align="end">
              <template #trigger="{ open }">
                <button
                  type="button"
                  class="btn-icon mt-1 me-1 size-7 shrink-0"
                  :aria-expanded="open"
                  :aria-label="t('action.more')"
                >
                  <MoreHorizontal class="size-4" aria-hidden="true" />
                </button>
              </template>

              <template #default="{ close }">
                <div class="w-48">
                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); emit('rename', conversation)"
                  >
                    <Pencil class="size-4 text-muted" aria-hidden="true" />
                    {{ t('assistant.rename') }}
                  </button>

                  <button
                    v-if="conversation.status === 'archived'"
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); emit('restore', conversation)"
                  >
                    <ArchiveRestore class="size-4 text-muted" aria-hidden="true" />
                    {{ t('assistant.restore') }}
                  </button>
                  <button
                    v-else
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink transition hover:bg-surface-2"
                    @click="close(); emit('archive', conversation)"
                  >
                    <Archive class="size-4 text-muted" aria-hidden="true" />
                    {{ t('assistant.archive') }}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-danger transition hover:bg-danger-soft"
                    @click="close(); emit('remove', conversation)"
                  >
                    <Trash2 class="size-4" aria-hidden="true" />
                    {{ t('action.delete') }}
                  </button>
                </div>
              </template>
            </BaseDropdown>
          </div>
        </li>
      </ul>
    </div>
  </aside>
</template>
