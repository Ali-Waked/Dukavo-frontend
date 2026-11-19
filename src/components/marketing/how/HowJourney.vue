<script setup lang="ts">
import type { Component } from 'vue'
import { Bot, MessageCircle, Package, ShoppingCart, UserCog, Users } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import SectionHeading from '@/components/marketing/SectionHeading.vue'
import JourneyStep from './JourneyStep.vue'
import JourneyConnectVisual from './visuals/JourneyConnectVisual.vue'
import JourneyCustomerVisual from './visuals/JourneyCustomerVisual.vue'
import JourneyOrderVisual from './visuals/JourneyOrderVisual.vue'
import JourneyFulfilVisual from './visuals/JourneyFulfilVisual.vue'
import JourneyAutomateVisual from './visuals/JourneyAutomateVisual.vue'
import JourneyTeamVisual from './visuals/JourneyTeamVisual.vue'

interface JourneyStepDefinition {
  icon: typeof MessageCircle
  titleKey: MessageKey
  bodyKey: MessageKey
  detailKey: MessageKey
  pointKeys: readonly MessageKey[]
  visual: Component
}

/**
 * The six moves of the operating loop.
 *
 * Order matters: channels arrive, the customer is recognised, the order is
 * recorded, stock and delivery follow, AI drafts the repetitive work, and the
 * team receives scoped access. Every point below names a capability the
 * product actually has; nothing is a future roadmap item.
 */
const STEPS: JourneyStepDefinition[] = [
  {
    icon: MessageCircle,
    titleKey: 'marketing.how.journeyConnectTitle',
    bodyKey: 'marketing.how.journeyConnectBody',
    detailKey: 'marketing.how.journeyConnectDetail',
    pointKeys: [
      'marketing.how.connectPoint1',
      'marketing.how.connectPoint2',
      'marketing.how.connectPoint3',
    ],
    visual: JourneyConnectVisual,
  },
  {
    icon: Users,
    titleKey: 'marketing.how.journeyCustomerTitle',
    bodyKey: 'marketing.how.journeyCustomerBody',
    detailKey: 'marketing.how.journeyCustomerDetail',
    pointKeys: [
      'marketing.how.customerPoint1',
      'marketing.how.customerPoint2',
      'marketing.how.customerPoint3',
    ],
    visual: JourneyCustomerVisual,
  },
  {
    icon: ShoppingCart,
    titleKey: 'marketing.how.journeyOrderTitle',
    bodyKey: 'marketing.how.journeyOrderBody',
    detailKey: 'marketing.how.journeyOrderDetail',
    pointKeys: [
      'marketing.how.orderPoint1',
      'marketing.how.orderPoint2',
      'marketing.how.orderPoint3',
    ],
    visual: JourneyOrderVisual,
  },
  {
    icon: Package,
    titleKey: 'marketing.how.journeyFulfilTitle',
    bodyKey: 'marketing.how.journeyFulfilBody',
    detailKey: 'marketing.how.journeyFulfilDetail',
    pointKeys: [
      'marketing.how.fulfilPoint1',
      'marketing.how.fulfilPoint2',
      'marketing.how.fulfilPoint3',
    ],
    visual: JourneyFulfilVisual,
  },
  {
    icon: Bot,
    titleKey: 'marketing.how.journeyAutomateTitle',
    bodyKey: 'marketing.how.journeyAutomateBody',
    detailKey: 'marketing.how.journeyAutomateDetail',
    pointKeys: [
      'marketing.how.automatePoint1',
      'marketing.how.automatePoint2',
      'marketing.how.automatePoint3',
    ],
    visual: JourneyAutomateVisual,
  },
  {
    icon: UserCog,
    titleKey: 'marketing.how.journeyTeamTitle',
    bodyKey: 'marketing.how.journeyTeamBody',
    detailKey: 'marketing.how.journeyTeamDetail',
    pointKeys: [
      'marketing.how.teamPoint1',
      'marketing.how.teamPoint2',
      'marketing.how.teamPoint3',
    ],
    visual: JourneyTeamVisual,
  },
]

const { t } = useI18n()
</script>

<template>
  <section id="journey" class="relative py-16 md:py-24">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div class="absolute inset-x-0 top-1/2 h-[40rem] -translate-y-1/2 bg-gradient-to-b from-transparent via-brand-soft/30 to-transparent dark:via-brand-700/10" />
    </div>

    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <SectionHeading
        :eyebrow="t('marketing.how.journeyEyebrow')"
        :title="t('marketing.how.loopTitle')"
        :description="t('marketing.how.loopBody')"
      />

      <div class="relative mt-14 md:mt-20">
        <!-- A quiet spine ties the alternating rows together on wide screens. -->
        <span
          class="absolute inset-y-10 start-1/2 hidden w-px bg-gradient-to-b from-transparent via-line to-transparent lg:block"
          aria-hidden="true"
        />

        <ol class="relative space-y-16 md:space-y-24">
          <JourneyStep
            v-for="(step, index) in STEPS"
            :key="step.titleKey"
            :index="index"
            :icon="step.icon"
            :title="t(step.titleKey)"
            :body="t(step.bodyKey)"
            :detail="t(step.detailKey)"
            :points="step.pointKeys.map((key) => t(key))"
            :reverse="index % 2 === 1"
            data-aos="fade-up"
            :data-aos-delay="index % 2 === 1 ? 40 : 0"
          >
            <template #visual>
              <component :is="step.visual" />
            </template>
          </JourneyStep>
        </ol>
      </div>
    </div>
  </section>
</template>
