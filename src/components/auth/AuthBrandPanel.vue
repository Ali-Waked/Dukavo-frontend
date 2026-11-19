<script setup lang="ts">
import type { Component } from 'vue'
import { Boxes, MessageCircle, Quote, Rocket } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'

/**
 * The shared desktop brand panel. AuthLayout places it in the inline-end column
 * of the split, so the grid flips with the document direction without a single
 * left/right utility. Decoration is aria-hidden; only the proposition, benefits
 * and testimonial are announced.
 */

const { t } = useI18n()

const benefits: { icon: Component; text: MessageKey }[] = [
  { icon: Rocket, text: 'auth.layout.benefit1' },
  { icon: Boxes, text: 'auth.layout.benefit2' },
  { icon: MessageCircle, text: 'auth.layout.benefit3' },
]
</script>

<template>
  <div class="auth-brand relative flex h-full flex-col justify-center overflow-hidden px-8 py-12 lg:px-12 xl:px-16">
    <!-- Grid + blur shapes: atmosphere only, never content. -->
    <div aria-hidden="true" class="auth-brand-grid pointer-events-none absolute inset-0 opacity-40" />
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -top-32 -start-24 size-96 rounded-full bg-brand-400/20 blur-3xl"
    />
    <div
      aria-hidden="true"
      class="pointer-events-none absolute -bottom-40 -end-20 size-[28rem] rounded-full bg-accent-400/10 blur-3xl"
    />

    <div class="relative z-10 mx-auto w-full max-w-xl">
      <p class="text-sm leading-6 font-semibold tracking-wide text-brand-200">
        {{ t('auth.layout.brandEyebrow') }}
      </p>
      <h2 class="mt-4 max-w-lg text-4xl leading-tight font-bold tracking-tight text-white xl:text-5xl">
        {{ t('auth.layout.brandTitle') }}
      </h2>
      <p class="mt-5 max-w-lg text-base leading-7 text-brand-100/85">
        {{ t('auth.layout.brandBody') }}
      </p>

      <ul class="mt-9 space-y-3.5" role="list">
        <li
          v-for="benefit in benefits"
          :key="benefit.text"
          class="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm"
        >
          <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-400/15 text-brand-200">
            <component :is="benefit.icon" class="size-4.5" aria-hidden="true" />
          </span>
          <span class="text-sm font-medium text-white/95">{{ t(benefit.text) }}</span>
        </li>
      </ul>

      <figure class="mt-9 border-s-2 border-brand-300/60 ps-5">
        <Quote class="size-5 text-brand-300/70" aria-hidden="true" />
        <blockquote class="mt-2 text-sm leading-6 text-brand-50/85">
          {{ t('auth.layout.quote') }}
        </blockquote>
        <figcaption class="mt-2 text-caption font-medium text-brand-200/80">
          {{ t('auth.layout.quoteAuthor') }}
        </figcaption>
      </figure>
    </div>
  </div>
</template>

<style scoped>
.auth-brand {
  background:
    radial-gradient(circle at 12% 8%, color-mix(in srgb, var(--color-brand-500) 34%, transparent), transparent 42%),
    radial-gradient(circle at 92% 96%, color-mix(in srgb, var(--color-accent-400) 12%, transparent), transparent 46%),
    linear-gradient(150deg, var(--color-brand-900) 0%, var(--color-brand-800) 52%, var(--color-slate-950) 100%);
}

.auth-brand-grid {
  background-image:
    linear-gradient(to right, rgb(255 255 255 / 0.055) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(255 255 255 / 0.055) 1px, transparent 1px);
  background-size: 44px 44px;
  mask-image: linear-gradient(to bottom, black, transparent 86%);
}
</style>
