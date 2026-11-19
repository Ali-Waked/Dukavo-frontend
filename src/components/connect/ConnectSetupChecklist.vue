<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { ArrowRight, CheckCircle2, Circle, EyeOff } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import { localized } from '@/utils/connect'
import type { ConnectSetup } from '@/types/connect'

/**
 * The Connect setup checklist.
 *
 * A step is complete because the underlying record exists — never because the
 * merchant ticked a box. Optional steps (messaging, AI, calendar) are excluded
 * from the percentage, so a workspace that does not use them is not told it is
 * failing setup.
 */
const props = defineProps<{
  setup: ConnectSetup
  canManage: boolean
}>()

const emit = defineEmits<{ dismiss: [] }>()

const { t, locale } = useI18n()

const arabic = computed(() => locale.value === 'ar')

const label = (step: { label: string; label_ar: string }): string =>
  localized(step.label, step.label_ar, arabic.value)

const detail = (step: { detail: string; detail_ar: string }): string =>
  localized(step.detail, step.detail_ar, arabic.value)
</script>

<template>
  <section class="surface p-5" aria-labelledby="connect-setup-title">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <h2 id="connect-setup-title" class="text-h4 font-semibold text-ink">
          {{ t('connect.setup.title') }}
        </h2>
        <p class="mt-1 max-w-2xl text-sm text-muted">{{ t('connect.setup.body') }}</p>
      </div>

      <div class="flex items-center gap-2">
        <BaseBadge v-if="setup.is_complete" tone="success" dot>
          {{ t('connect.setup.complete') }}
        </BaseBadge>
        <BaseButton
          v-if="canManage"
          variant="ghost"
          size="sm"
          :icon="EyeOff"
          @click="emit('dismiss')"
        >
          {{ t('connect.setup.dismiss') }}
        </BaseButton>
      </div>
    </div>

    <div class="mt-4">
      <div class="flex items-center justify-between gap-3 text-sm">
        <span class="font-medium text-ink">
          {{ t('connect.setup.progress', { done: setup.core_completed, total: setup.core_total }) }}
        </span>
        <span class="tabular-nums text-muted">{{ setup.percent }}%</span>
      </div>
      <div
        class="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        :aria-valuenow="setup.percent"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-label="t('connect.setup.title')"
      >
        <div
          class="h-full rounded-full bg-brand-700 transition-[width] duration-300"
          :style="{ width: `${setup.percent}%` }"
        />
      </div>
    </div>

    <ol class="mt-4 divide-y divide-line rounded-lg border border-line">
      <li v-for="step in setup.steps" :key="step.key" class="flex items-start gap-3 p-3.5">
        <component
          :is="step.done ? CheckCircle2 : Circle"
          class="mt-0.5 size-5 shrink-0"
          :class="step.done ? 'text-success' : 'text-subtle'"
          aria-hidden="true"
        />

        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <p class="text-sm font-medium" :class="step.done ? 'text-muted line-through' : 'text-ink'">
              {{ label(step) }}
            </p>
            <BaseBadge v-if="step.optional" tone="neutral" size="sm">
              {{ t('connect.setup.optional') }}
            </BaseBadge>
          </div>
          <p class="mt-0.5 text-caption text-muted">{{ detail(step) }}</p>
        </div>

        <RouterLink
          v-if="!step.done"
          :to="step.action_url"
          class="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-brand-ink hover:underline"
        >
          {{ t('connect.setup.open') }}
          <ArrowRight class="size-3.5 rtl:rotate-180" aria-hidden="true" />
        </RouterLink>
      </li>
    </ol>

    <div
      v-if="setup.next_step"
      class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-soft px-4 py-3"
    >
      <div class="min-w-0">
        <p class="text-caption font-semibold uppercase tracking-wide text-brand-ink">
          {{ t('connect.setup.next') }}
        </p>
        <p class="mt-0.5 text-sm font-medium text-ink">{{ label(setup.next_step) }}</p>
      </div>
      <BaseButton :to="setup.next_step.action_url" size="sm">
        {{ t('connect.setup.open') }}
      </BaseButton>
    </div>
  </section>
</template>
