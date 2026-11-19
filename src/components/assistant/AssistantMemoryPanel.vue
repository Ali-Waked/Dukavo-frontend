<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  Bot,
  Check,
  Eye,
  EyeOff,
  LoaderCircle,
  Pencil,
  Plus,
  RefreshCw,
  StickyNote,
  Trash2,
} from '@/components/icons'
import type { MessageKey } from '@/i18n'
import { useI18n } from '@/i18n'
import { useToast } from '@/composables/useToast'
import { ApiError } from '@/lib/axiosClient'
import { writableMemoryScopes } from '@/lib/assistantContext'
import {
  clearAssistantMemories,
  createAssistantMemory,
  deleteAssistantMemory,
  fetchAssistantMemories,
  updateAssistantMemory,
} from '@/services/assistantService'
import type {
  AssistantMemory,
  AssistantMemoryCategory,
  AssistantMemoryScope,
  AssistantScope,
} from '@/types/assistant'
import { formatDate, formatRelative } from '@/utils/format'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseDropdown from '@/components/ui/BaseDropdown.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSwitch from '@/components/ui/BaseSwitch.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'

/**
 * Memory, made inspectable.
 *
 * The assistant remembers only what the server allows it to remember, and every
 * remembered fact is shown here with its scope, category and source. Editing a
 * shared fact is not the same as reading it: a workspace fact needs `ai.approve`
 * and a store fact needs a resolved store. This panel mirrors those rules for
 * affordance only — the service enforces them again on every write.
 */
const props = defineProps<{
  open: boolean
  scope: AssistantScope
  storeId: number | null
  storeOptions: Array<{ value: string; label: string }>
  canApprove: boolean
}>()

const emit = defineEmits<{ close: []; changed: [] }>()
const { t } = useI18n()
const toast = useToast()

const SCOPE_KEYS: Record<AssistantMemoryScope, MessageKey> = {
  user: 'assistant.memory.scope.user',
  store: 'assistant.memory.scope.store',
  tenant: 'assistant.memory.scope.tenant',
}

const CATEGORY_KEYS: Record<AssistantMemoryCategory, MessageKey> = {
  preference: 'assistant.memory.category.preference',
  business: 'assistant.memory.category.business',
  conversation: 'assistant.memory.category.conversation',
  temporary: 'assistant.memory.category.temporary',
}

const SOURCE_KEYS: Record<AssistantMemory['source'], MessageKey> = {
  user: 'assistant.memory.source.user',
  assistant: 'assistant.memory.source.assistant',
  system: 'assistant.memory.source.system',
}

const memories = ref<AssistantMemory[]>([])
const loading = ref(false)
const error = ref<string | null>(null)

const filterScope = ref('')
const filterCategory = ref('')

const formOpen = ref(false)
const editing = ref<AssistantMemory | null>(null)
const saving = ref(false)
const formError = ref<string | null>(null)
const fieldErrors = ref<Record<string, string[]>>({})

const form = ref({
  scope: 'user',
  category: 'preference',
  key: '',
  value: '',
  pinned: false,
  expires_at: '',
})

const pendingDelete = ref<AssistantMemory | null>(null)
const pendingClear = ref<AssistantMemoryScope | null>(null)

const scopeOptions = computed(() => {
  const all: Array<{ value: AssistantMemoryScope; label: string }> = [
    { value: 'user', label: t('assistant.memory.scope.user') },
    { value: 'store', label: t('assistant.memory.scope.store') },
    { value: 'tenant', label: t('assistant.memory.scope.tenant') },
  ]
  return props.scope === 'platform' ? all.slice(0, 1) : all
})

const categoryOptions = computed(() =>
  (Object.keys(CATEGORY_KEYS) as AssistantMemoryCategory[]).map((value) => ({
    value,
    label: t(CATEGORY_KEYS[value]),
  })),
)

const writableScopes = computed(() =>
  writableMemoryScopes(props.scope, {
    canApprove: props.canApprove,
    hasStore: props.storeId !== null,
  }),
)

const writableScopeOptions = computed(() =>
  writableScopes.value.map((value) => ({ value, label: t(SCOPE_KEYS[value]) })),
)

const selectedStoreLabel = computed(
  () => props.storeOptions.find((option) => option.value === String(props.storeId))?.label ?? null,
)

function canWriteScope(scope: AssistantMemoryScope): boolean {
  return writableScopes.value.includes(scope)
}

function memoryError(caught: unknown): string {
  if (caught instanceof ApiError) {
    switch (caught.code) {
      case 'assistant_memory_sensitive':
        return t('assistant.memory.sensitive')
      case 'assistant_memory_too_long':
        return t('assistant.memory.tooLong')
      case 'assistant_memory_limit':
        return t('assistant.memory.limitHint')
      case 'assistant_memory_disabled':
        return t('assistant.memory.unavailable')
      case 'assistant_memory_store_required':
        return t('assistant.memory.storeRequired')
      case 'assistant_memory_tenant_forbidden':
        return t('assistant.memory.tenantForbidden')
      case 'assistant_memory_scope_unavailable':
        return t('assistant.memory.scopeUnavailable')
      default:
        return caught.message || t('assistant.error.generic')
    }
  }

  return t('assistant.error.generic')
}

async function load(): Promise<void> {
  if (!props.open) return

  loading.value = true
  error.value = null

  try {
    const result = await fetchAssistantMemories(props.scope, {
      ...(filterScope.value ? { scope: filterScope.value as AssistantMemoryScope } : {}),
      ...(filterCategory.value ? { category: filterCategory.value as AssistantMemoryCategory } : {}),
      ...(props.storeId ? { store_id: props.storeId } : {}),
      per_page: 100,
    })
    memories.value = result.data
  } catch (caught) {
    error.value = memoryError(caught)
  } finally {
    loading.value = false
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      pendingDelete.value = null
      pendingClear.value = null
      void load()
    }
  },
)

watch([filterScope, filterCategory, () => props.storeId], () => {
  if (props.open) void load()
})

function resetForm(): void {
  form.value = {
    scope: writableScopes.value[0] ?? 'user',
    category: 'preference',
    key: '',
    value: '',
    pinned: false,
    expires_at: '',
  }
  fieldErrors.value = {}
  formError.value = null
}

function openAdd(): void {
  editing.value = null
  resetForm()
  formOpen.value = true
}

function openEdit(memory: AssistantMemory): void {
  editing.value = memory
  form.value = {
    scope: memory.scope,
    category: memory.category,
    key: memory.key ?? '',
    value: memory.value,
    pinned: memory.pinned,
    expires_at: memory.expires_at ? memory.expires_at.slice(0, 10) : '',
  }
  fieldErrors.value = {}
  formError.value = null
  formOpen.value = true
}

function closeForm(): void {
  formOpen.value = false
  editing.value = null
  fieldErrors.value = {}
  formError.value = null
}

function replaceMemory(next: AssistantMemory): void {
  const index = memories.value.findIndex((memory) => memory.id === next.id)
  if (index >= 0) {
    memories.value[index] = next
  } else {
    memories.value.unshift(next)
  }
}

async function save(): Promise<void> {
  formError.value = null
  fieldErrors.value = {}

  const value = form.value.value.trim()
  if (value === '') {
    fieldErrors.value = { value: [t('assistant.memory.valuePlaceholder')] }
    return
  }

  if (form.value.scope === 'store' && props.storeId === null) {
    formError.value = t('assistant.memory.storeRequired')
    return
  }

  saving.value = true

  try {
    if (editing.value) {
      const updated = await updateAssistantMemory(
        props.scope,
        editing.value.id,
        {
          key: form.value.key.trim() || null,
          value,
          category: form.value.category as AssistantMemoryCategory,
          pinned: form.value.pinned,
          expires_at: form.value.expires_at || null,
        },
        editing.value.store_id ?? props.storeId ?? undefined,
      )
      replaceMemory(updated)
      toast.success(t('assistant.memory.updated'))
    } else {
      const created = await createAssistantMemory(props.scope, {
        scope: form.value.scope as AssistantMemoryScope,
        category: form.value.category as AssistantMemoryCategory,
        key: form.value.key.trim() || undefined,
        value,
        pinned: form.value.pinned,
        expires_at: form.value.expires_at || null,
        store_id: form.value.scope === 'store' ? props.storeId ?? undefined : undefined,
      })
      memories.value = [created, ...memories.value]
      toast.success(t('assistant.memory.saved'))
    }

    closeForm()
    emit('changed')
    await load()
  } catch (caught) {
    if (caught instanceof ApiError && caught.fields) {
      fieldErrors.value = caught.fields
    }
    formError.value = memoryError(caught)
  } finally {
    saving.value = false
  }
}

async function togglePin(memory: AssistantMemory): Promise<void> {
  if (!canWriteScope(memory.scope)) return

  try {
    const updated = await updateAssistantMemory(
      props.scope,
      memory.id,
      { pinned: !memory.pinned },
      memory.store_id ?? props.storeId ?? undefined,
    )
    replaceMemory(updated)
  } catch (caught) {
    toast.error(memoryError(caught))
  }
}

async function toggleDisabled(memory: AssistantMemory): Promise<void> {
  if (!canWriteScope(memory.scope)) return

  try {
    const updated = await updateAssistantMemory(
      props.scope,
      memory.id,
      { disabled: !memory.disabled },
      memory.store_id ?? props.storeId ?? undefined,
    )
    replaceMemory(updated)
  } catch (caught) {
    toast.error(memoryError(caught))
  }
}

async function confirmDelete(): Promise<void> {
  const memory = pendingDelete.value
  if (!memory) return

  try {
    await deleteAssistantMemory(props.scope, memory.id, memory.store_id ?? undefined)
    memories.value = memories.value.filter((row) => row.id !== memory.id)
    toast.success(t('assistant.memory.deleted'))
    pendingDelete.value = null
    emit('changed')
  } catch (caught) {
    toast.error(memoryError(caught))
  }
}

async function confirmClear(): Promise<void> {
  const scope = pendingClear.value
  if (!scope) return

  try {
    await clearAssistantMemories(props.scope, scope, scope === 'store' ? props.storeId ?? undefined : undefined)
    toast.success(t('assistant.memory.cleared'))
    pendingClear.value = null
    emit('changed')
    await load()
  } catch (caught) {
    toast.error(memoryError(caught))
  }
}
</script>

<template>
  <BaseModal
    :open="open"
    size="xl"
    :title="t('assistant.memory.title')"
    :description="t('assistant.memory.subtitle')"
    @close="emit('close')"
  >
    <div class="space-y-4">
      <BaseAlert tone="info">
        {{ t('assistant.memory.capability') }}
      </BaseAlert>

      <div class="flex flex-wrap items-end gap-2">
        <BaseSelect
          v-model="filterScope"
          class="min-w-40 flex-1 sm:flex-none"
          :label="t('assistant.memory.scope')"
          :options="[{ value: '', label: t('assistant.memory.filterScope') }, ...scopeOptions]"
        />
        <BaseSelect
          v-model="filterCategory"
          class="min-w-40 flex-1 sm:flex-none"
          :label="t('assistant.memory.category')"
          :options="[{ value: '', label: t('assistant.memory.filterCategory') }, ...categoryOptions]"
        />
        <div class="ms-auto flex items-center gap-2">
          <BaseButton size="sm" :disabled="writableScopes.length === 0" @click="openAdd">
            <Plus class="size-4" aria-hidden="true" />
            {{ t('assistant.memory.add') }}
          </BaseButton>
          <BaseDropdown align="end">
            <template #trigger="{ open: menuOpen }">
              <button
                type="button"
                class="btn-icon size-9"
                :disabled="writableScopes.length === 0"
                :aria-expanded="menuOpen"
                :aria-label="t('assistant.memory.clear')"
                :title="t('assistant.memory.clear')"
              >
                <Trash2 class="size-4" aria-hidden="true" />
              </button>
            </template>
            <template #default="{ close }">
              <div class="w-56">
                <p class="px-2.5 py-1.5 text-caption font-semibold text-muted">
                  {{ t('assistant.memory.clear') }}
                </p>
                <button
                  v-for="scope in writableScopes"
                  :key="scope"
                  type="button"
                  role="menuitem"
                  class="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm text-danger transition hover:bg-danger-soft"
                  @click="close(); pendingClear = scope"
                >
                  <Trash2 class="size-4" aria-hidden="true" />
                  {{ t(SCOPE_KEYS[scope]) }}
                </button>
              </div>
            </template>
          </BaseDropdown>
        </div>
      </div>

      <BaseAlert v-if="pendingClear" tone="warning" :title="t('assistant.memory.clearTitle', { scope: t(SCOPE_KEYS[pendingClear as AssistantMemoryScope]) })">
        <div class="flex flex-wrap items-center gap-2">
          <span>{{ t('assistant.memory.clearBody') }}</span>
          <BaseButton size="sm" variant="danger" @click="confirmClear">
            {{ t('assistant.memory.clearConfirm') }}
          </BaseButton>
          <BaseButton size="sm" variant="ghost" @click="pendingClear = null">
            {{ t('action.cancel') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <BaseAlert v-if="pendingDelete" tone="warning" :title="t('assistant.memory.deleteTitle')">
        <div class="space-y-2">
          <p>{{ t('assistant.memory.deleteBody') }}</p>
          <p class="rounded-md border border-line bg-surface px-2.5 py-1.5 text-sm text-ink" dir="auto">
            {{ pendingDelete.value }}
          </p>
          <div class="flex flex-wrap items-center gap-2">
            <BaseButton size="sm" variant="danger" @click="confirmDelete">
              {{ t('assistant.memory.deleteConfirm') }}
            </BaseButton>
            <BaseButton size="sm" variant="ghost" @click="pendingDelete = null">
              {{ t('action.cancel') }}
            </BaseButton>
          </div>
        </div>
      </BaseAlert>

      <form
        v-if="formOpen"
        class="space-y-3 rounded-xl border border-line bg-surface-2 p-4"
        @submit.prevent="save"
      >
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-h4 font-semibold text-ink">
            {{ editing ? t('assistant.memory.editTitle') : t('assistant.memory.addTitle') }}
          </h3>
          <button
            type="button"
            class="btn-icon size-8"
            :aria-label="t('common.close')"
            @click="closeForm"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>

        <BaseAlert v-if="formError" tone="danger">{{ formError }}</BaseAlert>

        <div class="grid gap-3 sm:grid-cols-2">
          <BaseSelect
            v-if="!editing"
            v-model="form.scope"
            :label="t('assistant.memory.scope')"
            :options="writableScopeOptions"
            required
          />
          <div v-else class="space-y-1.5">
            <span class="block text-sm font-medium text-ink">{{ t('assistant.memory.scope') }}</span>
            <BaseBadge tone="brand">{{ t(SCOPE_KEYS[form.scope as AssistantMemoryScope]) }}</BaseBadge>
          </div>

          <BaseSelect
            v-model="form.category"
            :label="t('assistant.memory.category')"
            :options="categoryOptions"
            required
          />
        </div>

        <p v-if="form.scope === 'store'" class="text-small text-muted">
          {{ selectedStoreLabel ? t('assistant.storeScopeHint') : t('assistant.memory.storeRequired') }}
        </p>

        <BaseInput
          v-model="form.key"
          :label="t('assistant.memory.key')"
          :placeholder="t('assistant.memory.keyPlaceholder')"
          :error="fieldErrors.key?.[0] ?? null"
        />

        <BaseTextarea
          v-model="form.value"
          :label="t('assistant.memory.value')"
          :placeholder="t('assistant.memory.valuePlaceholder')"
          :error="fieldErrors.value?.[0] ?? null"
          :rows="3"
          :maxlength="500"
          required
        />

        <div class="grid gap-3 sm:grid-cols-2">
          <BaseInput
            v-model="form.expires_at"
            type="date"
            :label="t('assistant.memory.expiresAt')"
            :hint="t('assistant.memory.expiresHint')"
            :error="fieldErrors.expires_at?.[0] ?? null"
          />
          <div class="pt-6">
            <BaseSwitch
              v-model="form.pinned"
              :label="t('assistant.memory.pinned')"
              :hint="t('assistant.memory.pinnedHint')"
            />
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-end gap-2">
          <BaseButton type="button" variant="ghost" @click="closeForm">
            {{ t('action.cancel') }}
          </BaseButton>
          <BaseButton type="submit" :loading="saving">
            {{ t('assistant.memory.save') }}
          </BaseButton>
        </div>
      </form>

      <div v-if="loading && memories.length === 0" class="flex items-center justify-center gap-2 py-10 text-sm text-muted">
        <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
        {{ t('assistant.memory.loading') }}
      </div>

      <BaseAlert v-else-if="error" tone="danger" :title="t('assistant.memory.loadError')">
        <div class="flex flex-col items-start gap-2">
          <span>{{ error }}</span>
          <BaseButton size="sm" variant="secondary" @click="load">
            <RefreshCw class="size-4" aria-hidden="true" />
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <BaseEmptyState
        v-else-if="memories.length === 0"
        compact
        :icon="StickyNote"
        :title="t('assistant.memory.empty')"
        :description="t('assistant.memory.emptyHint')"
      />

      <ul v-else class="space-y-2">
        <li
          v-for="memory in memories"
          :key="memory.id"
          class="rounded-xl border border-line bg-surface p-3"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <BaseBadge size="sm" tone="brand">{{ t(SCOPE_KEYS[memory.scope]) }}</BaseBadge>
                <BaseBadge size="sm" tone="neutral">{{ t(CATEGORY_KEYS[memory.category]) }}</BaseBadge>
                <BaseBadge v-if="memory.pinned" size="sm" tone="warning">
                  {{ t('assistant.memory.pinnedBadge') }}
                </BaseBadge>
                <BaseBadge v-if="memory.disabled" size="sm" tone="danger">
                  {{ t('assistant.memory.disabled') }}
                </BaseBadge>
              </div>

              <p class="mt-2 text-sm font-medium text-ink" dir="auto">{{ memory.value }}</p>
              <p v-if="memory.key" class="mt-0.5 text-small text-muted" dir="auto">{{ memory.key }}</p>
              <p class="mt-1 text-caption text-muted">
                {{ t(SOURCE_KEYS[memory.source]) }}
                <span aria-hidden="true">·</span>
                {{ formatRelative(memory.updated_at) }}
                <span v-if="memory.expires_at" aria-hidden="true">·</span>
                <span v-if="memory.expires_at">{{ formatDate(memory.expires_at) }}</span>
              </p>
            </div>

            <div v-if="canWriteScope(memory.scope)" class="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                class="btn-icon size-8"
                :aria-label="memory.pinned ? t('assistant.memory.unpin') : t('assistant.memory.pin')"
                :title="memory.pinned ? t('assistant.memory.unpin') : t('assistant.memory.pin')"
                :class="memory.pinned ? 'text-warning-ink' : ''"
                @click="togglePin(memory)"
              >
                <Check class="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn-icon size-8"
                :aria-label="memory.disabled ? t('assistant.memory.enable') : t('assistant.memory.disable')"
                :title="memory.disabled ? t('assistant.memory.enable') : t('assistant.memory.disable')"
                @click="toggleDisabled(memory)"
              >
                <Eye v-if="memory.disabled" class="size-4" aria-hidden="true" />
                <EyeOff v-else class="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn-icon size-8"
                :aria-label="t('action.edit')"
                :title="t('action.edit')"
                @click="openEdit(memory)"
              >
                <Pencil class="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                class="btn-icon size-8 text-danger"
                :aria-label="t('action.delete')"
                :title="t('action.delete')"
                @click="pendingDelete = memory"
              >
                <Trash2 class="size-4" aria-hidden="true" />
              </button>
            </div>
            <p v-else class="max-w-48 shrink-0 text-caption text-muted">
              {{ t('assistant.memory.readOnly') }}
            </p>
          </div>
        </li>
      </ul>

      <p class="flex items-center gap-2 text-caption text-muted">
        <Bot class="size-4 shrink-0" aria-hidden="true" />
        {{ t('assistant.memory.subtitle') }}
      </p>
    </div>
  </BaseModal>
</template>
