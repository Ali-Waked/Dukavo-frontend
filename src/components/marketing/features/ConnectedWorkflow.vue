<script setup lang="ts">
import { CheckCircle2, MessageCircle, Package, ShoppingCart, UserCog, Users } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import { useInView } from '@/composables/useInView'
import BaseButton from '@/components/ui/BaseButton.vue'

/**
 * The capability loop, told as one connected journey.
 *
 * The same six moments the product actually handles — conversation, customer,
 * order, stock, team, completed order — drawn as a single line. The line only
 * draws when the section reaches the viewport, and reduced-motion visitors see
 * the finished state immediately. The words carry the meaning; the line is
 * an enhancement.
 */
const { t } = useI18n()
const { el, inView } = useInView<HTMLDivElement>({ threshold: 0.15 })

interface Step {
  icon: typeof MessageCircle
  titleKey: MessageKey
  bodyKey: MessageKey
}

const STEPS: Step[] = [
  {
    icon: MessageCircle,
    titleKey: 'marketing.home.stepConversation',
    bodyKey: 'marketing.home.stepConversationBody',
  },
  {
    icon: Users,
    titleKey: 'marketing.home.stepCustomer',
    bodyKey: 'marketing.home.stepCustomerBody',
  },
  {
    icon: ShoppingCart,
    titleKey: 'marketing.home.stepOrder',
    bodyKey: 'marketing.home.stepOrderBody',
  },
  {
    icon: Package,
    titleKey: 'marketing.home.stepInventory',
    bodyKey: 'marketing.home.stepInventoryBody',
  },
  {
    icon: UserCog,
    titleKey: 'marketing.home.stepTeam',
    bodyKey: 'marketing.home.stepTeamBody',
  },
  {
    icon: CheckCircle2,
    titleKey: 'marketing.features.workflowOutcome',
    bodyKey: 'marketing.features.workflowOutcomeBody',
  },
]
</script>

<template>
  <section
    class="border-y border-line bg-surface-2 py-16 md:py-24"
    aria-labelledby="features-workflow-heading"
  >
    <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div class="max-w-2xl" data-aos="fade-up">
        <p class="flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-brand-ink">
          <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
          {{ t('marketing.features.workflowEyebrow') }}
        </p>
        <h2
          id="features-workflow-heading"
          class="mt-3 text-[clamp(1.6rem,1.35rem+1.1vw,2.5rem)] leading-tight font-semibold tracking-tight text-ink"
        >
          {{ t('marketing.features.workflowTitle') }}
        </h2>
        <p class="mt-3 text-body leading-relaxed text-muted">
          {{ t('marketing.features.workflowBody') }}
        </p>
      </div>

      <div ref="el" class="relative mt-10 lg:mt-14" :class="{ 'is-visible': inView }">
        <!-- Desktop connector -->
        <div class="pointer-events-none absolute inset-x-0 top-5 hidden lg:block" aria-hidden="true">
          <div class="h-px bg-line">
            <div class="workflow-fill-x h-px bg-brand-700" />
          </div>
        </div>

        <!-- Mobile connector -->
        <div
          class="pointer-events-none absolute start-5 top-5 bottom-8 w-px bg-line lg:hidden"
          aria-hidden="true"
        >
          <div class="workflow-fill-y h-full w-px bg-brand-700" />
        </div>

        <ol class="grid gap-6 lg:grid-cols-6 lg:gap-4">
          <li
            v-for="(step, index) in STEPS"
            :key="step.titleKey"
            class="step relative flex gap-4 lg:block"
            :style="{ '--step-delay': `${index * 90}ms` }"
          >
            <span
              class="relative z-10 grid size-10 shrink-0 place-items-center rounded-full border text-caption font-semibold"
              :class="
                index === STEPS.length - 1
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-line bg-surface text-brand-ink shadow-xs'
              "
            >
              <component
                :is="step.icon"
                class="size-4"
                aria-hidden="true"
                :class="index === STEPS.length - 1 ? 'text-white' : ''"
              />
            </span>

            <div class="min-w-0 lg:mt-4">
              <p class="text-caption font-medium text-subtle">
                {{ t('marketing.features.workflowStepLabel', { step: index + 1 }) }}
              </p>
              <h3
                class="mt-1 text-h4 font-semibold"
                :class="index === STEPS.length - 1 ? 'text-brand-ink' : 'text-ink'"
              >
                {{ t(step.titleKey) }}
              </h3>
              <p class="mt-1 text-caption leading-relaxed text-muted">{{ t(step.bodyKey) }}</p>
            </div>
          </li>
        </ol>
      </div>

      <div class="mt-10 flex flex-wrap items-center gap-4">
        <BaseButton variant="secondary" to="/how-it-works">
          {{ t('marketing.features.seeWorkflow') }}
        </BaseButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.workflow-fill-x {
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 1.1s var(--ease-out-quart);
}

:global([dir='rtl']) .workflow-fill-x {
  transform-origin: right;
}

.workflow-fill-y {
  transform: scaleY(0);
  transform-origin: top;
  transition: transform 1.1s var(--ease-out-quart);
}

.is-visible .workflow-fill-x {
  transform: scaleX(1);
}

.is-visible .workflow-fill-y {
  transform: scaleY(1);
}

.step {
  opacity: 0;
  transform: translateY(12px);
  transition:
    opacity 0.6s var(--ease-out-quart),
    transform 0.6s var(--ease-out-quart);
  transition-delay: var(--step-delay, 0ms);
}

.is-visible .step {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .workflow-fill-x,
  .workflow-fill-y,
  .step {
    transition: none;
  }

  .workflow-fill-x {
    transform: scaleX(1);
  }

  .workflow-fill-y {
    transform: scaleY(1);
  }

  .step {
    opacity: 1;
    transform: none;
  }
}
</style>
