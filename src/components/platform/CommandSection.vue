<script setup lang="ts">
import { useI18n } from '@/i18n'
import { AlertTriangle, Info, ShieldCheck, type LucideIcon } from '@/components/icons'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'

/**
 * One independently resolved surface of the Platform Overview.
 *
 * The command-center endpoint resolves each section on its own. This shell
 * keeps the distinction visible: a section that failed to load, a section the
 * operator may not read, a section with no rows yet, and a section whose rows
 * were loaded but are all zero are four different states.
 */
export type CommandSectionState = 'ready' | 'unavailable' | 'unauthorized' | 'failed'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    state: CommandSectionState
    loading?: boolean
    empty?: boolean
    emptyTitle?: string
    emptyDescription?: string
    icon?: LucideIcon
    /** Adds more vertical rhythm to list-heavy sections. */
    padded?: boolean
  }>(),
  {
    description: undefined,
    loading: false,
    empty: false,
    emptyTitle: undefined,
    emptyDescription: undefined,
    icon: undefined,
    padded: true,
  },
)

const { t } = useI18n()
</script>

<template>
  <section
    class="surface flex flex-col p-5"
    :aria-label="title"
    :aria-busy="loading || undefined"
  >
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="flex min-w-0 items-start gap-3">
        <span
          v-if="icon"
          class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink"
          aria-hidden="true"
        >
          <component :is="icon" class="size-4.5" />
        </span>
        <div class="min-w-0">
          <h2 class="text-h4 font-semibold text-ink">{{ title }}</h2>
          <p v-if="description" class="mt-0.5 text-small text-muted">{{ description }}</p>
        </div>
      </div>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-2">
        <slot name="actions" />
      </div>
    </div>

    <div class="mt-4 flex-1" :class="padded ? '' : '-mx-1'">
      <BaseSkeleton v-if="loading" :rows="3" height="h-4" />

      <BaseEmptyState
        v-else-if="state === 'failed'"
        compact
        :icon="AlertTriangle"
        :title="t('platform.command.sectionFailed')"
        :description="t('platform.command.sectionFailedHint')"
      />

      <BaseEmptyState
        v-else-if="state === 'unauthorized'"
        compact
        :icon="ShieldCheck"
        :title="t('platform.command.sectionRestricted')"
        :description="t('platform.command.sectionRestrictedHint')"
      />

      <BaseEmptyState
        v-else-if="state === 'unavailable'"
        compact
        :icon="Info"
        :title="t('platform.command.sectionUnavailable')"
        :description="t('platform.command.sectionUnavailableHint')"
      />

      <BaseEmptyState
        v-else-if="empty"
        compact
        :title="emptyTitle ?? t('common.noResults')"
        :description="emptyDescription"
      />

      <slot v-else />
    </div>
  </section>
</template>
