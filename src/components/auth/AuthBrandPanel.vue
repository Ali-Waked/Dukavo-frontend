<script setup lang="ts">
import type { Component } from 'vue'
import { Boxes, MessageCircle, Rocket } from '@/components/icons'
import HeroOrbs from '@/components/ui/HeroOrbs.vue'
import { useI18n, type MessageKey } from '@/i18n'

/**
 * The shared desktop brand panel. AuthLayout places it in the inline-end column
 * of the split, so the grid flips with the document direction without a single
 * left/right utility.
 *
 * It is the v4 hero band: flat `bg-hero` with the drifting orbs, no gradients
 * or glows. It carries only the proposition and three real capabilities. It
 * has no testimonial: Dukavo has no attributable customer quote to show, and
 * the program forbids invented ones.
 */

const { t } = useI18n()

const benefits: { icon: Component; text: MessageKey }[] = [
  { icon: Rocket, text: 'auth.layout.benefit1' },
  { icon: Boxes, text: 'auth.layout.benefit2' },
  { icon: MessageCircle, text: 'auth.layout.benefit3' },
]
</script>

<template>
  <div class="relative flex h-full flex-col justify-center overflow-hidden bg-hero px-8 py-12 lg:px-12 xl:px-16">
    <HeroOrbs size="lg" />

    <div class="relative z-10 mx-auto w-full max-w-xl">
      <p class="text-sm leading-6 font-semibold tracking-wide text-accent-400">
        {{ t('auth.layout.brandEyebrow') }}
      </p>
      <h2 class="mt-4 max-w-lg text-4xl leading-tight font-bold tracking-tight text-on-hero xl:text-5xl">
        {{ t('auth.layout.brandTitle') }}
      </h2>
      <p class="mt-5 max-w-lg text-base leading-7 text-hero-muted">
        {{ t('auth.layout.brandBody') }}
      </p>

      <ul class="mt-9 space-y-3.5" role="list">
        <li
          v-for="benefit in benefits"
          :key="benefit.text"
          class="flex items-center gap-3 rounded-xl border border-on-hero/14 bg-on-hero/6 px-4 py-3"
        >
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-on-hero/8 text-accent-400">
            <component :is="benefit.icon" class="size-4.5" aria-hidden="true" />
          </span>
          <span class="text-sm font-medium text-on-hero">{{ t(benefit.text) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>
