<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { CheckCircle2, CircleMinus, Info, LoaderCircle, RefreshCw, Settings } from '@/components/icons'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { hasMessage, useI18n, type MessageKey } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import PricingHero from '@/components/marketing/pricing/PricingHero.vue'
import SectionHeading from '@/components/marketing/SectionHeading.vue'
import PricingCard from '@/components/marketing/PricingCard.vue'
import FaqAccordion from '@/components/marketing/FaqAccordion.vue'
import CtaSection from '@/components/marketing/CtaSection.vue'
import { fetchPublicFaq, fetchPublicFeatures, fetchPublicPricing } from '@/services/marketingService'
import type { FaqEntry, MarketingFeature, PricingPlan } from '@/types/marketing'

/**
 * Public pricing.
 *
 * Plans come from the platform editor, so the page only presents what has been
 * published. A null price is a real state ("not decided yet"), never zero, and
 * self-service registration is the only public path — purchasable plans carry
 * slug instead of implying a checkout that does not exist.
 *
 * Because no plan-specific entitlement is enforced yet, a comparison table
 * would be fiction. The capability section below instead states what every
 * tenant can use today, what needs provider setup, and what is still planned.
 */

const { t } = useI18n()
const { set: setSeo } = useSeo()
const { target: ctaTarget, registrationOpen } = useRegistrationCta()

const plans = ref<PricingPlan[]>([])
const faq = ref<FaqEntry[]>([])
const features = ref<MarketingFeature[]>([])
const loading = ref(true)
const featuresLoading = ref(true)
const error = ref<string | null>(null)

const sorted = computed(() =>
  plans.value.filter((plan) => plan.active).sort((a, b) => a.sort_order - b.sort_order),
)

interface CapabilityGroup {
  id: string
  titleKey: MessageKey
  features: MarketingFeature[]
  tone: 'success' | 'neutral' | 'info'
}

const heroCounts = computed(() => ({
  available: features.value.filter(
    (feature) => feature.availability === 'available' && !feature.requires_configuration,
  ).length,
  setup: features.value.filter(
    (feature) => feature.availability === 'available' && feature.requires_configuration,
  ).length,
  partial: features.value.filter((feature) => feature.availability === 'partial').length,
  planned: features.value.filter((feature) => feature.availability === 'coming_soon').length,
}))

const capabilityGroups = computed<CapabilityGroup[]>(() => {
  const available = features.value.filter(
    (feature) => feature.availability === 'available' && !feature.requires_configuration,
  )
  const setup = features.value.filter(
    (feature) => feature.availability === 'available' && feature.requires_configuration,
  )
  const partial = features.value.filter((feature) => feature.availability === 'partial')
  const planned = features.value.filter((feature) => feature.availability === 'coming_soon')

  const groups: CapabilityGroup[] = [
    { id: 'available', titleKey: 'pricing.capabilityAvailable', features: available, tone: 'success' },
    { id: 'setup', titleKey: 'pricing.capabilitySetup', features: setup, tone: 'neutral' },
    { id: 'partial', titleKey: 'pricing.capabilityPartial', features: partial, tone: 'neutral' },
    { id: 'planned', titleKey: 'pricing.capabilityPlanned', features: planned, tone: 'info' },
  ]

  return groups.filter((group) => group.features.length > 0)
})

function featureName(feature: MarketingFeature): string {
  const key = `marketing.features.item.${feature.slug}.name`
  return hasMessage(key) ? t(key) : feature.name
}

const pricingFaq = computed(() => {
  const relevant = faq.value.filter((entry) => {
    const category = entry.category?.toLowerCase()
    return !category || category === 'pricing' || category === 'plans' || category === 'general'
  })
  return (relevant.length > 0 ? relevant : faq.value).slice(0, 6)
})

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    plans.value = await fetchPublicPricing()
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

async function loadFeatures(): Promise<void> {
  featuresLoading.value = true
  try {
    const result = await fetchPublicFeatures()
    features.value = result.features
  } catch {
    features.value = []
  } finally {
    featuresLoading.value = false
  }
}

async function loadFaq(): Promise<void> {
  try {
    faq.value = await fetchPublicFaq()
  } catch {
    faq.value = []
  }
}

/**
 * Plan copy and FAQ answers are both resolved from the request locale, so a
 * language switch must refetch them. The surrounding labels update instantly
 * from the local catalogue; only the server-resolved content is reloaded.
 */
async function refreshLocalized(): Promise<void> {
  const [planResult, faqResult] = await Promise.allSettled([fetchPublicPricing(), fetchPublicFaq()])

  if (planResult.status === 'fulfilled') {
    plans.value = planResult.value
  }

  if (faqResult.status === 'fulfilled') {
    faq.value = faqResult.value
  }
}

useLocaleRefresh(refreshLocalized)

onMounted(async () => {
  setSeo({
    title: t('pricing.title'),
    description: t('pricing.heroBody'),
    type: 'website',
  })
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
  await Promise.all([load(), loadFaq(), loadFeatures()])
})
</script>

<template>
  <div>
    <PricingHero
      :available-count="heroCounts.available"
      :setup-count="heroCounts.setup"
      :partial-count="heroCounts.partial"
      :planned-count="heroCounts.planned"
      :loading="featuresLoading || features.length === 0"
    />

    <section id="plans" class="scroll-mt-24 py-16 md:py-24">
      <div class="mx-auto max-w-7xl px-4 md:px-6">
        <div class="mx-auto mb-10 flex max-w-3xl items-start gap-3 rounded-xl border border-brand-soft-border bg-brand-soft p-4 text-small text-brand-ink">
          <span class="mt-0.5 size-2 shrink-0 rounded-full bg-brand-700" aria-hidden="true" />
          <p>{{ t('pricing.inviteNote') }}</p>
        </div>

        <div v-if="loading" class="mx-auto flex max-w-md items-center justify-center gap-2 py-16 text-muted" role="status">
          <LoaderCircle class="size-5 animate-spin" aria-hidden="true" />
          <span>{{ t('state.loading') }}</span>
        </div>

        <BaseAlert v-else-if="error" tone="danger" :title="t('error.title')" class="mx-auto max-w-md">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <span>{{ error }}</span>
            <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
              {{ t('action.retry') }}
            </BaseButton>
          </div>
        </BaseAlert>

        <BaseEmptyState
          v-else-if="sorted.length === 0"
          :icon="CircleMinus"
          :title="t('pricing.emptyTitle')"
          :description="t('pricing.emptyBody')"
        />

        <div v-else class="grid items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
          <PricingCard
            v-for="(plan, index) in sorted"
            :key="plan.id"
            :plan="plan"
            data-aos="fade-up"
            :data-aos-delay="index * 60"
          />
        </div>

        <p class="mx-auto mt-8 max-w-2xl text-center text-small text-muted">
          {{ t('pricing.taxNote') }}
        </p>
      </div>
    </section>

    <section v-if="capabilityGroups.length > 0" class="border-t border-line bg-surface-2 py-16 md:py-24">
      <div class="mx-auto max-w-6xl px-4 md:px-6">
        <SectionHeading
          :eyebrow="t('pricing.capabilityEyebrow')"
          :title="t('pricing.capabilityTitle')"
          :description="t('pricing.capabilityBody')"
        />

        <div class="mt-10 grid gap-5 sm:grid-cols-2">
          <article
            v-for="(group, index) in capabilityGroups"
            :key="group.id"
            class="surface flex flex-col p-6"
            data-aos="fade-up"
            :data-aos-delay="index * 50"
          >
            <div class="flex items-center justify-between gap-3">
              <h3 class="text-h3 font-semibold text-ink">{{ t(group.titleKey) }}</h3>
              <BaseBadge :tone="group.tone" size="sm">{{ group.features.length }}</BaseBadge>
            </div>

            <ul class="mt-4 space-y-2.5">
              <li
                v-for="feature in group.features"
                :key="feature.slug"
                class="flex items-start gap-2 text-small text-ink"
              >
                <CheckCircle2
                  v-if="group.id === 'available'"
                  class="mt-0.5 size-3.5 shrink-0 text-success"
                  aria-hidden="true"
                />
                <Settings
                  v-else-if="group.id === 'setup'"
                  class="mt-0.5 size-3.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <Info
                  v-else
                  class="mt-0.5 size-3.5 shrink-0 text-muted"
                  aria-hidden="true"
                />
                <span>
                  {{ featureName(feature) }}
                  <span v-if="feature.note" class="block text-caption text-subtle">{{ feature.note }}</span>
                </span>
              </li>
            </ul>
          </article>
        </div>

        <p class="mx-auto mt-8 max-w-2xl text-center text-small text-muted">
          {{ t('pricing.capabilityNote') }}
        </p>
      </div>
    </section>

    <section v-if="pricingFaq.length > 0" class="border-y border-line bg-surface-2 py-16 md:py-24">
      <div class="mx-auto max-w-3xl px-4 md:px-6">
        <SectionHeading
          :eyebrow="t('marketing.home.faqEyebrow')"
          :title="t('pricing.faqTitle')"
          :description="t('pricing.faqBody')"
        />
        <div class="mt-8" data-aos="fade-up">
          <FaqAccordion :items="pricingFaq" id-prefix="pricing-faq" />
        </div>
        <p class="mt-6 text-center text-small text-muted">
          {{ t('pricing.faqMore') }}
          <RouterLink to="/help" class="font-medium text-brand-ink hover:underline">
            {{ t('marketing.nav.help') }}
          </RouterLink>
        </p>
      </div>
    </section>

    <div class="pt-16 md:pt-24">
      <CtaSection
        :title="t('pricing.ctaTitle')"
        :body="t('pricing.ctaBody')"
        :primary-label="t('marketing.pricing.registerCta')"
        :primary-to="ctaTarget"
        :secondary-label="t('marketing.nav.contact')"
        secondary-to="/contact"
      />
    </div>
  </div>
</template>
