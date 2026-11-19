<script setup lang="ts">
import { CheckCircle2, Info, type LucideIcon } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * One row of the six-step journey.
 *
 * The layout alternates: copy on the leading side for even steps and on the
 * trailing side for odd ones, so the eye moves across the page instead of down
 * a stack of identical cards. On small screens the copy always comes first and
 * the illustration follows, which keeps the explanation ahead of the sample
 * data.
 */
defineProps<{
  index: number
  icon: LucideIcon
  title: string
  body: string
  detail: string
  points: readonly string[]
  reverse?: boolean
}>()

const { t } = useI18n()
</script>

<template>
  <li class="relative">
    <div class="grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
      <div class="min-w-0" :class="reverse ? 'lg:order-2' : ''">
        <div class="flex items-center gap-3">
          <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
            <component :is="icon" class="size-5" aria-hidden="true" />
          </span>
          <span class="text-caption font-semibold tracking-[0.16em] text-muted uppercase">
            {{ t('marketing.how.stepLabel', { step: index + 1 }) }}
          </span>
          <span class="h-px flex-1 bg-line" aria-hidden="true" />
        </div>

        <h3 class="mt-5 text-[clamp(1.5rem,1.3rem+0.9vw,2rem)] leading-tight font-semibold tracking-tight text-ink">
          {{ title }}
        </h3>
        <p class="mt-3 text-[clamp(0.9375rem,0.9rem+0.2vw,1.0625rem)] leading-relaxed text-muted">
          {{ body }}
        </p>

        <ul class="mt-5 grid gap-2.5">
          <li
            v-for="point in points"
            :key="point"
            class="flex items-start gap-2.5 text-body text-ink"
          >
            <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
            <span>{{ point }}</span>
          </li>
        </ul>

        <p class="mt-5 flex items-start gap-2 rounded-xl border border-line bg-surface-2/70 p-3 text-small text-muted">
          <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{{ detail }}</span>
        </p>
      </div>

      <div class="relative min-w-0" :class="reverse ? 'lg:order-1' : ''">
        <span
          class="pointer-events-none absolute -top-10 end-2 hidden text-[5.5rem] leading-none font-bold text-line/60 select-none lg:block"
          aria-hidden="true"
        >
          {{ String(index + 1).padStart(2, '0') }}
        </span>
        <slot name="visual" />
      </div>
    </div>
  </li>
</template>
