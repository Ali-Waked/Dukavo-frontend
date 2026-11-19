<script setup lang="ts">
import { Pencil } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * Review-step summary. Each group carries the wizard step it came from, so an
 * Edit button is a direct route back to the field that produced the value.
 */

defineProps<{
  groups: Array<{
    title: string
    step: number
    rows: Array<{ label: string; value: string }>
  }>
}>()

const emit = defineEmits<{ edit: [step: number] }>()
const { t } = useI18n()
</script>

<template>
  <div class="overflow-hidden rounded-2xl border border-line bg-surface">
    <section
      v-for="(group, index) in groups"
      :key="group.title"
      class="flex items-start justify-between gap-4 px-4 py-4"
      :class="index > 0 ? 'border-t border-line' : ''"
    >
      <div class="min-w-0">
        <p class="text-caption font-semibold tracking-wide text-subtle">{{ group.title }}</p>
        <dl class="mt-1.5 space-y-0.5">
          <div v-for="row in group.rows" :key="row.label" class="flex flex-wrap items-baseline gap-x-2">
            <dt class="text-small text-muted">{{ row.label }}</dt>
            <dd class="min-w-0 text-sm font-medium break-words text-ink">{{ row.value || '—' }}</dd>
          </div>
        </dl>
      </div>

      <button
        type="button"
        class="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-small font-semibold text-brand-ink transition hover:bg-brand-soft"
        :aria-label="t('auth.summary.editGroup', { group: group.title })"
        @click="emit('edit', group.step)"
      >
        <Pencil class="size-3.5" aria-hidden="true" />
        {{ t('register.edit') }}
      </button>
    </section>
  </div>
</template>
