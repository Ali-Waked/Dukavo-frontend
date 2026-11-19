<script setup lang="ts">
import { computed } from 'vue'
import { LoaderCircle, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { useI18n } from '@/i18n'
import { assistantUnavailableKey } from '@/lib/assistantContext'
import type { AssistantStatus } from '@/types/assistant'

/**
 * The honest answer to "can the assistant answer right now?".
 *
 * The server owns the vocabulary (`feature_disabled`, `plan_excludes_assistant`,
 * `no_provider`, …) and this component only translates it. It never infers
 * availability from a failed request: a 503 is shown as a failed turn, while a
 * status payload with `available: false` is shown as a configuration state the
 * merchant cannot fix by retrying.
 */
const props = defineProps<{
  status: AssistantStatus | null
  loading: boolean
  error: string | null
}>()

const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()

const available = computed(() => props.status?.available === true)
const reasonKey = computed(() => assistantUnavailableKey(props.status?.reason))
</script>

<template>
  <div v-if="loading && !status" class="flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-3 text-sm text-muted">
    <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
    {{ t('assistant.status.checking') }}
  </div>

  <BaseAlert v-else-if="error" tone="danger" :title="t('assistant.status.error')">
    <div class="flex flex-wrap items-center gap-3">
      <span>{{ error }}</span>
      <BaseButton size="sm" variant="secondary" @click="emit('retry')">
        <RefreshCw class="size-4" aria-hidden="true" />
        {{ t('assistant.status.retry') }}
      </BaseButton>
    </div>
  </BaseAlert>

  <BaseAlert v-else-if="status && !available" tone="warning" :title="t('assistant.status.title')">
    <div class="flex flex-wrap items-center gap-3">
      <span>{{ t(reasonKey) }}</span>
      <BaseButton size="sm" variant="secondary" @click="emit('retry')">
        <RefreshCw class="size-4" aria-hidden="true" />
        {{ t('assistant.status.retry') }}
      </BaseButton>
    </div>
  </BaseAlert>
</template>
