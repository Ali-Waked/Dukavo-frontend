<script setup lang="ts">
import { ArrowRight, Lock, MessageCircle, Settings, Store, type LucideIcon } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import SectionHeading from '@/components/marketing/SectionHeading.vue'

/**
 * The three onboarding stages.
 *
 * They are written as stages, not self-serve steps: the closing note repeats
 * that onboarding is invitation-based and that an account is reviewed before
 * activation. No card links to a registration form.
 */
interface Stage {
  icon: LucideIcon
  titleKey: MessageKey
  bodyKey: MessageKey
}

const STAGES: Stage[] = [
  {
    icon: Settings,
    titleKey: 'marketing.how.setupCatalogueTitle',
    bodyKey: 'marketing.how.setupCatalogueBody',
  },
  {
    icon: MessageCircle,
    titleKey: 'marketing.how.setupChannelsTitle',
    bodyKey: 'marketing.how.setupChannelsBody',
  },
  {
    icon: Store,
    titleKey: 'marketing.how.setupStorefrontTitle',
    bodyKey: 'marketing.how.setupStorefrontBody',
  },
]

const { t } = useI18n()
</script>

<template>
  <section class="border-y border-line bg-surface-2 py-16 md:py-24">
    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <SectionHeading
        :eyebrow="t('marketing.how.setupEyebrow')"
        :title="t('marketing.how.setupTitle')"
        :description="t('marketing.how.setupBody')"
      />

      <ol class="mt-12 grid gap-5 md:grid-cols-3">
        <li
          v-for="(stage, index) in STAGES"
          :key="stage.titleKey"
          class="relative"
          data-aos="fade-up"
          :data-aos-delay="index * 70"
        >
          <div class="surface h-full p-6 transition-shadow duration-200 hover:shadow-md">
            <div class="flex items-start justify-between gap-3">
              <span class="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
                <component :is="stage.icon" class="size-5" aria-hidden="true" />
              </span>
              <span class="metric text-[1.75rem] leading-none font-semibold text-line" aria-hidden="true">
                0{{ index + 1 }}
              </span>
            </div>

            <p class="mt-5 text-caption font-semibold tracking-[0.14em] text-muted uppercase">
              {{ t('marketing.how.setupStage', { stage: index + 1 }) }}
            </p>
            <h3 class="mt-1.5 text-h3 font-semibold text-ink">{{ t(stage.titleKey) }}</h3>
            <p class="mt-2 text-body text-muted">{{ t(stage.bodyKey) }}</p>
          </div>

          <ArrowRight
            v-if="index < STAGES.length - 1"
            class="absolute -end-4 top-1/2 z-10 hidden size-4 text-line-strong rtl:-scale-x-100 md:block"
            aria-hidden="true"
          />
        </li>
      </ol>

      <p class="mx-auto mt-8 flex max-w-2xl items-start gap-2.5 rounded-xl border border-line bg-surface p-4 text-small text-muted">
        <Lock class="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
        <span>{{ t('marketing.how.setupNote') }}</span>
      </p>
    </div>
  </section>
</template>
