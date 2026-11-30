<script setup lang="ts">
import { MessageCircle, Package, ShoppingCart, Users } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import BaseButton from '@/components/ui/BaseButton.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import HeroBackdrop from '@/components/marketing/HeroBackdrop.vue'

/**
 * About hero: the vision, then the loop it closes.
 *
 * The headline and intro stay server-authored (the About page is editorially
 * managed), while the visual is a diagram of the four moments Dukavo connects:
 * conversation, order, stock and team. It is a diagram, not a product
 * screenshot, and it is labelled as such.
 */
defineProps<{
  title: string
  intro: string | null
}>()

const { t } = useI18n()
const { target: ctaTarget, labelKey: ctaLabelKey } = useRegistrationCta()

const nodes = [
  { icon: MessageCircle, key: 'about.hero.visualConversation' },
  { icon: ShoppingCart, key: 'about.hero.visualOrder' },
  { icon: Package, key: 'about.hero.visualStock' },
  { icon: Users, key: 'about.hero.visualTeam' },
] as const
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <HeroBackdrop
      :show-gradient="true"
      gradient-class="absolute inset-x-0 top-0 h-[32rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15"
      :show-grid="true"
      grid-class="hero-grid absolute inset-x-0 top-0 h-[32rem] opacity-60"
      :circles="[
        { class: 'absolute -end-24 top-24 size-72 rounded-full bg-accent-400/10 blur-3xl', duration: 31, delay: -12, breathe: 1.06 },
      ]"
    />

    <div class="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8 lg:pt-24">
      <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
            {{ t('about.heroBadge') }}
          </span>

          <h1
            class="mt-6 text-[clamp(1.9rem,1.55rem+2.2vw,3.5rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            {{ title }}
          </h1>

          <p
            v-if="intro"
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ intro }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
            <BaseButton size="lg" :to="ctaTarget">{{ t(ctaLabelKey) }}</BaseButton>
            <BaseButton size="lg" variant="secondary" to="/contact">
              {{ t('about.contactCta') }}
            </BaseButton>
          </div>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <div class="relative mx-auto w-full max-w-[26rem]">
            <div
              class="pointer-events-none absolute -inset-5 rounded-[2rem] bg-gradient-to-br from-brand-100/60 via-transparent to-accent-400/10 blur-2xl"
              aria-hidden="true"
            />

            <div class="relative">
              <div class="pointer-events-none absolute inset-0" aria-hidden="true">
                <span class="absolute start-1/2 top-0 h-full w-px -translate-x-1/2 bg-line rtl:translate-x-1/2" />
                <span class="absolute top-1/2 start-0 h-px w-full -translate-y-1/2 bg-line" />
              </div>

              <div class="relative grid grid-cols-2 gap-3">
                <div
                  v-for="node in nodes"
                  :key="node.key"
                  class="rounded-xl border border-line bg-surface p-4 shadow-xs"
                >
                  <span
                    class="grid size-9 place-items-center rounded-lg bg-brand-soft text-brand-ink ring-1 ring-brand-ring"
                  >
                    <component :is="node.icon" class="size-4" aria-hidden="true" />
                  </span>
                  <p class="mt-2.5 text-small font-semibold text-ink">{{ t(node.key) }}</p>
                </div>
              </div>

              <div class="pointer-events-none absolute inset-0 grid place-items-center">
                <span
                  class="grid size-14 place-items-center rounded-full border border-brand-soft-border bg-surface shadow-lg"
                >
                  <AppLogo variant="icon" :height="30" alt="" />
                </span>
              </div>
            </div>

            <p class="mt-6 text-center text-caption font-medium text-muted">
              {{ t('about.hero.visualLabel') }}
            </p>
            <p class="mt-1 text-center text-caption leading-relaxed text-subtle">
              {{ t('about.hero.visualNote') }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-grid {
  background-image:
    linear-gradient(to right, var(--border-line) 1px, transparent 1px),
    linear-gradient(to bottom, var(--border-line) 1px, transparent 1px);
  background-size: 3rem 3rem;
  mask-image: radial-gradient(ellipse 70% 60% at 50% 0%, black, transparent 75%);
}
</style>
