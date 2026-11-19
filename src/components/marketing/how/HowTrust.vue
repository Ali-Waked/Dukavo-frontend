<script setup lang="ts">
import { Lock, ShieldCheck, UserPlus, Users, type LucideIcon } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'

/**
 * How access is granted, stated plainly.
 *
 * Four facts the product can prove: access starts with an invitation, an
 * account is reviewed before it is activated, permissions are scoped to the
 * tenant, and a teammate only sees the modules their role grants. There is no
 * badge wall here — a certification claim would be an invention.
 */
interface TrustPoint {
  icon: LucideIcon
  titleKey: MessageKey
  bodyKey: MessageKey
}

const POINTS: TrustPoint[] = [
  {
    icon: UserPlus,
    titleKey: 'marketing.how.trustPoint1Title',
    bodyKey: 'marketing.how.trustPoint1Body',
  },
  {
    icon: ShieldCheck,
    titleKey: 'marketing.how.trustPoint2Title',
    bodyKey: 'marketing.how.trustPoint2Body',
  },
  {
    icon: Lock,
    titleKey: 'marketing.how.trustPoint3Title',
    bodyKey: 'marketing.how.trustPoint3Body',
  },
  {
    icon: Users,
    titleKey: 'marketing.how.trustPoint4Title',
    bodyKey: 'marketing.how.trustPoint4Body',
  },
]

const { t } = useI18n()
</script>

<template>
  <section class="py-16 md:py-24">
    <div class="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div
        class="relative overflow-hidden rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8 md:p-10"
        data-aos="fade-up"
      >
        <div class="pointer-events-none absolute inset-0" aria-hidden="true">
          <div class="absolute -end-20 -top-24 size-56 rounded-full bg-brand-soft opacity-80 blur-3xl" />
          <div class="absolute -bottom-24 -start-16 size-48 rounded-full bg-accent-400/5 blur-3xl" />
        </div>

        <div class="relative grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div class="min-w-0">
            <span class="inline-flex items-center gap-2 rounded-full border border-line bg-canvas px-3 py-1 text-caption font-medium text-muted">
              <span class="size-1.5 rounded-full bg-brand-700" aria-hidden="true" />
              {{ t('marketing.how.trustEyebrow') }}
            </span>
            <h2 class="mt-4 text-h1 font-semibold tracking-tight text-ink">
              {{ t('marketing.how.trustTitle') }}
            </h2>
            <p class="mt-3 max-w-md text-body text-muted">
              {{ t('marketing.how.trustBody') }}
            </p>
          </div>

          <ul class="grid gap-4 sm:grid-cols-2 sm:gap-5">
            <li
              v-for="(point, index) in POINTS"
              :key="point.titleKey"
              class="flex items-start gap-3 rounded-xl border border-line bg-canvas p-3.5"
              data-aos="fade-up"
              :data-aos-delay="index * 60"
            >
              <span class="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
                <component :is="point.icon" class="size-4" aria-hidden="true" />
              </span>
              <div class="min-w-0">
                <h3 class="text-small font-semibold text-ink">{{ t(point.titleKey) }}</h3>
                <p class="mt-1 text-caption leading-relaxed text-muted">{{ t(point.bodyKey) }}</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>
