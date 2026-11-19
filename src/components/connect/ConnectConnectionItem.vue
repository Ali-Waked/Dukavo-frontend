<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertTriangle,
  ExternalLink,
  Link2Off,
  Pencil,
  RefreshCw,
  Wrench,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import ConnectStateBadge from '@/components/connect/ConnectStateBadge.vue'
import { fixCause, fixSteps, isManagedElsewhere } from '@/utils/connect'
import { formatDateTime } from '@/utils/format'
import type { ConnectConnection } from '@/types/connect'

/**
 * One stored connection, wherever it came from.
 *
 * The row is read-only apart from the actions the owning module supports. A
 * failing connection always shows the probable cause and the steps that resolve
 * it; the provider's raw message is kept separate so an exception string never
 * masquerades as advice.
 */
const props = withDefaults(
  defineProps<{
    connection: ConnectConnection
    providerName: string
    canManage?: boolean
    busy?: boolean
  }>(),
  { canManage: false, busy: false },
)

const emit = defineEmits<{
  test: [connection: ConnectConnection]
  edit: [connection: ConnectConnection]
  disconnect: [connection: ConnectConnection]
}>()

const { t, locale } = useI18n()

const arabic = computed(() => locale.value === 'ar')
const managedElsewhere = computed(() => isManagedElsewhere(props.connection.source))
const canProbe = computed(
  () => ['channel', 'ai', 'calendar'].includes(props.connection.source),
)

const label = computed(
  () => props.connection.account_label || props.connection.external_account_id || props.providerName,
)

const checked = computed(() =>
  props.connection.last_checked_at
    ? formatDateTime(props.connection.last_checked_at)
    : t('connect.neverChecked'),
)

const fix = computed(() => props.connection.fix)
</script>

<template>
  <article class="surface p-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <p class="text-sm font-semibold text-ink">{{ label }}</p>
          <ConnectStateBadge
            :label="connection.state_label"
            :label-ar="connection.state_label_ar"
            :tone="connection.state_tone"
            size="sm"
            dot
          />
        </div>

        <p class="mt-1 text-caption text-muted">
          {{ providerName }}
          <template v-if="connection.store_name"> · {{ connection.store_name }}</template>
          <template v-if="connection.external_account_id && connection.external_account_id !== label">
            · <span class="font-mono">{{ connection.external_account_id }}</span>
          </template>
        </p>

        <p class="mt-1 text-caption text-subtle">
          {{ t('connect.lastChecked') }}: {{ checked }}
        </p>

        <p
          v-if="connection.error_message"
          class="mt-2 flex items-start gap-1.5 text-caption text-danger"
        >
          <AlertTriangle class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{{ connection.error_message }}</span>
        </p>
      </div>

      <div v-if="canManage" class="flex flex-wrap items-center gap-2">
        <template v-if="managedElsewhere">
          <BaseButton variant="secondary" size="sm" :icon="ExternalLink" :to="connection.manage_url">
            {{ t('connect.manageInModule') }}
          </BaseButton>
        </template>

        <template v-else>
          <BaseButton
            v-if="canProbe"
            variant="ghost"
            size="sm"
            :icon="RefreshCw"
            :loading="busy"
            @click="emit('test', connection)"
          >
            {{ t('connect.test') }}
          </BaseButton>
          <BaseButton variant="ghost" size="sm" :icon="Pencil" @click="emit('edit', connection)">
            {{ t('connect.edit') }}
          </BaseButton>
          <BaseButton
            variant="ghost"
            size="sm"
            :icon="Link2Off"
            @click="emit('disconnect', connection)"
          >
            {{ t('connect.disconnect') }}
          </BaseButton>
        </template>
      </div>
    </div>

    <details v-if="fix" class="mt-3 rounded-lg border border-line bg-surface-2 px-3 py-2">
      <summary class="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
        <Wrench class="size-4 shrink-0 text-muted" aria-hidden="true" />
        {{ t('connect.fix.title') }}
        <span class="text-caption font-normal text-subtle">{{ fix.code }}</span>
      </summary>

      <div class="mt-2.5 space-y-2 text-sm">
        <div>
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.fix.cause') }}
          </p>
          <p class="mt-0.5 text-muted">{{ fixCause(fix, arabic) }}</p>
        </div>

        <div>
          <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('connect.fix.steps') }}
          </p>
          <ol class="mt-1 list-decimal space-y-1 ps-5 text-muted">
            <li v-for="(step, index) in fixSteps(fix, arabic)" :key="index">{{ step }}</li>
          </ol>
        </div>

        <div class="flex flex-wrap items-center gap-2 pt-1">
          <BaseButton variant="link" size="sm" :icon="ExternalLink" :to="fix.guide_url">
            {{ t('connect.fix.openGuide') }}
          </BaseButton>
          <span v-if="fix.support" class="text-caption text-subtle">
            {{ t('connect.fix.support') }}
          </span>
        </div>
      </div>
    </details>
  </article>
</template>
