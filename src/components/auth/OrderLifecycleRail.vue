<script setup lang="ts">
import { useI18n } from '@/i18n'
import { ORDER_JOURNEY } from './orderJourney'

/**
 * Tablet-sized version of the sign-in order journey.
 *
 * The full orbit needs a tall panel that a portrait tablet does not have, so
 * this is the compact telling: five readable stations on one line, no motion,
 * no captions. Phones hide it entirely and keep the focus on the form.
 */
const { t } = useI18n()
</script>

<template>
  <section class="rounded-xl border border-line bg-surface/70 px-4 py-5 sm:px-6">
    <p class="eyebrow text-center">{{ t('auth.loginAsideEyebrow') }}</p>

    <div class="relative mt-4">
      <span
        class="absolute inset-x-6 top-5 h-px bg-gradient-to-r from-transparent via-line to-transparent"
        aria-hidden="true"
      />
      <ol class="relative grid grid-cols-5 gap-2">
        <li
          v-for="stage in ORDER_JOURNEY"
          :key="stage.id"
          class="flex min-w-0 flex-col items-center gap-2 text-center"
        >
          <span
            class="grid size-10 place-items-center rounded-full border border-line bg-surface text-brand-ink shadow-xs"
          >
            <component :is="stage.icon" class="size-4" :stroke-width="1.75" aria-hidden="true" />
          </span>
          <span class="text-caption leading-tight font-medium text-muted">
            {{ t(stage.labelKey) }}
          </span>
        </li>
      </ol>
    </div>
  </section>
</template>

<style scoped>
/* `.eyebrow` is unlayered in typography.css; the scoped attribute lets Arabic
   drop the tracked Latin setting without touching every other eyebrow. */
[dir='rtl'] .eyebrow {
  letter-spacing: normal;
}
</style>
