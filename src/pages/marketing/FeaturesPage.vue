<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ArrowLeftRight,
  ArrowRight,
  Bell,
  Bot,
  Boxes,
  CheckCircle2,
  CircleMinus,
  FileText,
  Info,
  Languages,
  Layers,
  LifeBuoy,
  LoaderCircle,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from '@/components/icons'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { hasMessage, useI18n, type MessageKey } from '@/i18n'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import PageHero from '@/components/marketing/PageHero.vue'
import SectionHeading from '@/components/marketing/SectionHeading.vue'
import CtaSection from '@/components/marketing/CtaSection.vue'
import { fetchPublicFeatures } from '@/services/marketingService'
import type { MarketingFeature } from '@/types/marketing'

/**
 * The public capability catalogue.
 *
 * Grouping and availability come from the backend (`config/dukavo.php`), not
 * from a list in this file: a capability that is not released, or that needs a
 * provider account before a merchant can use it, says so on the card. That is
 * the whole point of this page — no feature is presented as ready when it is
 * only planned.
 */

interface FeatureCategory {
  id: string
  titleKey: MessageKey
  bodyKey: MessageKey
  icon: LucideIcon
}

const CATEGORY_META: FeatureCategory[] = [
  {
    id: 'catalogue',
    titleKey: 'marketing.features.categories.catalogue.title',
    bodyKey: 'marketing.features.categories.catalogue.body',
    icon: Boxes,
  },
  {
    id: 'sales',
    titleKey: 'marketing.features.categories.sales.title',
    bodyKey: 'marketing.features.categories.sales.body',
    icon: ShoppingCart,
  },
  {
    id: 'channels',
    titleKey: 'marketing.features.categories.channels.title',
    bodyKey: 'marketing.features.categories.channels.body',
    icon: MessageCircle,
  },
  {
    id: 'storefront',
    titleKey: 'marketing.features.categories.storefront.title',
    bodyKey: 'marketing.features.categories.storefront.body',
    icon: Store,
  },
  {
    id: 'ai',
    titleKey: 'marketing.features.categories.ai.title',
    bodyKey: 'marketing.features.categories.ai.body',
    icon: Bot,
  },
  {
    id: 'automation',
    titleKey: 'marketing.features.categories.automation.title',
    bodyKey: 'marketing.features.categories.automation.body',
    icon: Workflow,
  },
  {
    id: 'insights',
    titleKey: 'marketing.features.categories.insights.title',
    bodyKey: 'marketing.features.categories.insights.body',
    icon: TrendingUp,
  },
  {
    id: 'workspace',
    titleKey: 'marketing.features.categories.workspace.title',
    bodyKey: 'marketing.features.categories.workspace.body',
    icon: UserCog,
  },
]

const FEATURE_ICONS: Record<string, LucideIcon> = {
  products: Package,
  inventory: Boxes,
  'stock-transfers': ArrowLeftRight,
  bundles: Layers,
  orders: ShoppingCart,
  customers: Users,
  conversations: MessageCircle,
  recovery: Wallet,
  whatsapp: Phone,
  instagram: MessageCircle,
  messenger: MessageSquare,
  telegram: MessageCircle,
  'email-channel': Mail,
  sms: Phone,
  storefront: Store,
  'public-cart': ShoppingCart,
  'guest-checkout': ShoppingCart,
  'order-tracking': MapPin,
  payments: Wallet,
  shipping: Truck,
  'ai-copilot': Bot,
  'ai-summary': FileText,
  'ai-translation': Languages,
  'ai-insights': TrendingUp,
  'ai-providers': Workflow,
  automation: Settings,
  'automation-rules': Workflow,
  analytics: TrendingUp,
  'profit-intelligence': TrendingUp,
  'inventory-intelligence': Boxes,
  team: UserCog,
  'multi-store': Store,
  translations: Languages,
  notifications: Bell,
  mobile: Phone,
  'help-center': LifeBuoy,
}

const WORKFLOW_STEPS: MessageKey[] = [
  'marketing.home.stepConversation',
  'marketing.home.stepCustomer',
  'marketing.home.stepOrder',
  'marketing.home.stepInventory',
  'marketing.home.stepTeam',
]

const { t } = useI18n()
const { set: setSeo } = useSeo()

const features = ref<MarketingFeature[]>([])
const loading = ref(true)
const error = ref<string | null>(null)

const groups = computed(() =>
  CATEGORY_META.map((category) => ({
    ...category,
    features: features.value.filter((feature) => feature.category === category.id),
  })).filter((category) => category.features.length > 0),
)

const availableCount = computed(
  () => features.value.filter((feature) => feature.availability === 'available').length,
)

const channelCount = computed(
  () =>
    features.value.filter(
      (feature) => feature.category === 'channels' && feature.availability === 'available',
    ).length,
)

const areaCount = computed(() => groups.value.length)

function localized(key: string, fallback: string): string {
  return hasMessage(key) ? t(key) : fallback
}

function featureName(feature: MarketingFeature): string {
  return localized(`marketing.features.item.${feature.slug}.name`, feature.name)
}

function featureDescription(feature: MarketingFeature): string {
  return localized(`marketing.features.item.${feature.slug}.description`, feature.description)
}

function featureIcon(slug: string): LucideIcon {
  return FEATURE_ICONS[slug] ?? Layers
}

function availabilityLabel(feature: MarketingFeature): string {
  if (feature.availability === 'partial') return t('marketing.features.partial')
  if (feature.availability === 'coming_soon') return t('marketing.features.comingSoon')
  return t('marketing.features.available')
}

function availabilityTone(feature: MarketingFeature): 'success' | 'warning' | 'info' {
  if (feature.availability === 'partial') return 'warning'
  if (feature.availability === 'coming_soon') return 'info'
  return 'success'
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchPublicFeatures()
    features.value = result.features
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  setSeo({
    title: t('marketing.features.title'),
    description: t('marketing.features.heroBody'),
    type: 'website',
  })
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
  void load()
})
</script>

<template>
  <div>
    <PageHero
      :eyebrow="t('marketing.features.eyebrow')"
      :title="t('marketing.features.title')"
      :description="t('marketing.features.heroBody')"
    >
      <template #actions>
        <BaseButton size="lg" to="/waitlist">{{ t('marketing.nav.waitlistCta') }}</BaseButton>
        <BaseButton size="lg" variant="secondary" to="/how-it-works">
          {{ t('marketing.features.seeWorkflow') }}
        </BaseButton>
      </template>

      <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          class="rounded-2xl border border-line bg-surface/80 p-4 text-center shadow-xs backdrop-blur"
        >
          <dt class="order-2 mt-1 text-caption text-muted">{{ t('marketing.features.statCapabilities') }}</dt>
          <dd class="metric text-h2 font-semibold text-ink">{{ availableCount }}</dd>
        </div>
        <div
          class="rounded-2xl border border-line bg-surface/80 p-4 text-center shadow-xs backdrop-blur"
        >
          <dt class="order-2 mt-1 text-caption text-muted">{{ t('marketing.features.statChannels') }}</dt>
          <dd class="metric text-h2 font-semibold text-ink">{{ channelCount }}</dd>
        </div>
        <div
          class="rounded-2xl border border-line bg-surface/80 p-4 text-center shadow-xs backdrop-blur"
        >
          <dt class="order-2 mt-1 text-caption text-muted">{{ t('marketing.features.statAreas') }}</dt>
          <dd class="metric text-h2 font-semibold text-ink">{{ areaCount }}</dd>
        </div>
        <div
          class="rounded-2xl border border-line bg-surface/80 p-4 text-center shadow-xs backdrop-blur"
        >
          <dt class="order-2 mt-1 text-caption text-muted">{{ t('marketing.features.statApproval') }}</dt>
          <dd class="metric text-h2 font-semibold text-ink">100%</dd>
        </div>
      </dl>
    </PageHero>

    <section class="sticky top-16 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <nav class="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 py-2 md:px-6" :aria-label="t('marketing.features.categoriesLabel')">
        <a
          v-for="group in groups"
          :key="group.id"
          :href="`#${group.id}`"
          class="inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-small font-medium text-muted transition hover:bg-surface-2 hover:text-ink"
        >
          <component :is="group.icon" class="size-4" aria-hidden="true" />
          {{ t(group.titleKey) }}
        </a>
      </nav>
    </section>

    <section class="py-16 md:py-24">
      <div class="mx-auto max-w-6xl px-4 md:px-6">
        <div v-if="loading" class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" role="status">
          <span class="sr-only">{{ t('state.loading') }}</span>
          <div v-for="n in 6" :key="n" class="surface h-52 animate-pulse-soft" />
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
          v-else-if="groups.length === 0"
          :icon="CircleMinus"
          :title="t('marketing.features.emptyTitle')"
          :description="t('marketing.features.emptyBody')"
        />

        <div v-else class="space-y-20">
          <section
            v-for="group in groups"
            :id="group.id"
            :key="group.id"
            class="scroll-mt-32"
            :aria-labelledby="`${group.id}-heading`"
          >
            <SectionHeading
              :eyebrow="t('marketing.features.categoriesLabel')"
              :title="t(group.titleKey)"
              :description="t(group.bodyKey)"
              align="start"
            />

            <div class="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <article
                v-for="(feature, index) in group.features"
                :key="feature.slug"
                class="surface flex flex-col p-6"
                data-aos="fade-up"
                :data-aos-delay="index * 40"
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <span class="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
                    <component :is="featureIcon(feature.slug)" class="size-5" aria-hidden="true" />
                  </span>
                  <span class="flex flex-wrap items-center justify-end gap-1.5">
                    <BaseBadge
                      v-if="feature.requires_configuration && feature.availability !== 'coming_soon'"
                      tone="neutral"
                      size="sm"
                    >
                      {{ t('marketing.features.needsSetup') }}
                    </BaseBadge>
                    <BaseBadge
                      :tone="availabilityTone(feature)"
                      size="sm"
                      :dot="feature.availability === 'available'"
                    >
                      {{ availabilityLabel(feature) }}
                    </BaseBadge>
                  </span>
                </div>

                <h3 class="mt-4 text-h3 font-semibold text-ink">{{ featureName(feature) }}</h3>
                <p class="mt-2 text-body leading-relaxed text-muted">{{ featureDescription(feature) }}</p>

                <p
                  v-if="feature.note"
                  class="mt-auto flex items-start gap-1.5 pt-4 text-caption leading-relaxed text-subtle"
                >
                  <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>{{ feature.note }}</span>
                </p>
                <span
                  v-else
                  class="mt-auto inline-flex items-center gap-1.5 pt-4 text-caption text-subtle"
                >
                  <CheckCircle2 class="size-3.5 shrink-0 text-success" aria-hidden="true" />
                  {{ t('marketing.features.included') }}
                </span>
              </article>
            </div>
          </section>
        </div>
      </div>
    </section>

    <section class="border-y border-line bg-surface-2 py-16 md:py-24">
      <div class="mx-auto max-w-6xl px-4 md:px-6">
        <SectionHeading
          :eyebrow="t('marketing.home.storyEyebrow')"
          :title="t('marketing.features.workflowTitle')"
          :description="t('marketing.features.workflowBody')"
        />

        <ol class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <li
            v-for="(step, index) in WORKFLOW_STEPS"
            :key="step"
            class="surface flex flex-col p-5"
            data-aos="fade-up"
            :data-aos-delay="index * 50"
          >
            <span class="metric grid size-9 place-items-center rounded-full bg-brand-700 text-sm font-semibold text-white">
              {{ index + 1 }}
            </span>
            <h3 class="mt-4 text-h4 font-semibold text-ink">{{ t(step) }}</h3>
            <span class="mt-4 inline-flex items-center gap-1 text-caption text-subtle">
              {{ index < WORKFLOW_STEPS.length - 1 ? t('marketing.features.nextStep') : t('marketing.features.done') }}
              <ArrowRight v-if="index < WORKFLOW_STEPS.length - 1" class="size-3.5 rtl:-scale-x-100" aria-hidden="true" />
              <CheckCircle2 v-else class="size-3.5 text-success" aria-hidden="true" />
            </span>
          </li>
        </ol>

        <div class="mt-8 text-center">
          <BaseButton variant="secondary" to="/how-it-works">
            {{ t('marketing.features.seeWorkflow') }}
          </BaseButton>
        </div>
      </div>
    </section>

    <div class="pt-16 md:pt-24">
      <CtaSection
        :title="t('marketing.features.ctaTitle')"
        :body="t('marketing.features.ctaBody')"
        :primary-label="t('marketing.nav.waitlistCta')"
        :secondary-label="t('marketing.nav.contact')"
        secondary-to="/contact"
      />
    </div>
  </div>
</template>
