<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Bot,
  Boxes,
  CheckCircle2,
  CircleMinus,
  Clock,
  MessageCircle,
  RefreshCw,
  Settings,
  ShoppingCart,
  Store,
  TrendingUp,
  UserCog,
  Workflow,
  type LucideIcon,
} from '@/components/icons'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { useI18n, type MessageKey } from '@/i18n'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSpinner from '@/components/ui/BaseSpinner.vue'
import CtaSection from '@/components/marketing/CtaSection.vue'
import FeaturesHero from '@/components/marketing/features/FeaturesHero.vue'
import CapabilityNav from '@/components/marketing/features/CapabilityNav.vue'
import CapabilitySection from '@/components/marketing/features/CapabilitySection.vue'
import ConnectedWorkflow from '@/components/marketing/features/ConnectedWorkflow.vue'
import { fetchPublicFeatures } from '@/services/marketingService'
import type { MarketingFeature } from '@/types/marketing'

/**
 * The public capability catalogue.
 *
 * Grouping, names, descriptions, availability and notes all come from the
 * backend (`config/dukavo.php`), so the page cannot advertise a capability the
 * product does not have or present a setup-dependent one as ready. This file
 * composes the experience: hero, availability legend, sticky area navigation,
 * eight deliberately varied sections, the connected workflow and the closing
 * invitation. The counts shown in the hero are derived from the same response.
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

/** Legend mirrors the four states the badge component renders. */
const LEGEND = [
  { icon: CheckCircle2, label: 'marketing.features.available', hint: 'marketing.features.legendAvailable', tone: 'text-success' },
  { icon: Settings, label: 'marketing.features.needsSetup', hint: 'marketing.features.legendSetup', tone: 'text-brand-ink' },
  { icon: CircleMinus, label: 'marketing.features.partial', hint: 'marketing.features.legendPartial', tone: 'text-warning-ink' },
  { icon: Clock, label: 'marketing.features.comingSoon', hint: 'marketing.features.legendComingSoon', tone: 'text-info-ink' },
] as const

const { t } = useI18n()
const { set: setSeo } = useSeo()

const features = ref<MarketingFeature[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const activeId = ref('')

const groups = computed(() =>
  CATEGORY_META.map((category) => ({
    ...category,
    features: features.value.filter((feature) => feature.category === category.id),
  })).filter((category) => category.features.length > 0),
)

const navItems = computed(() =>
  groups.value.map((group) => ({
    id: group.id,
    label: t(group.titleKey),
    icon: group.icon,
  })),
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

let frame = 0

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function updateActive(): void {
  const sections = groups.value
    .map((group) => document.getElementById(group.id))
    .filter((section): section is HTMLElement => section !== null)

  if (sections.length === 0) return

  const threshold = 168
  let current = sections[0]!.id

  for (const section of sections) {
    if (section.getBoundingClientRect().top <= threshold) {
      current = section.id
    }
  }

  // The last area is short; without this it never becomes active.
  const atBottom =
    window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
  if (atBottom) {
    current = sections[sections.length - 1]!.id
  }

  activeId.value = current
}

function onScroll(): void {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    updateActive()
  })
}

function scrollToCategory(id: string): void {
  const section = document.getElementById(id)
  if (!section) return

  const top = section.getBoundingClientRect().top + window.scrollY - 136
  window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  activeId.value = id
}

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    const result = await fetchPublicFeatures()
    features.value = Array.isArray(result?.features) ? result.features : []
    await nextTick()
    activeId.value = groups.value[0]?.id ?? ''
    updateActive()
  } catch (caught) {
    error.value = errorMessage(caught)
    features.value = []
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
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  void load()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (frame) {
    cancelAnimationFrame(frame)
    frame = 0
  }
})
</script>

<template>
  <div>
    <FeaturesHero
      :available-count="availableCount"
      :channel-count="channelCount"
      :area-count="areaCount"
      :loading="loading || Boolean(error)"
    />

    <!-- Availability legend -->
    <section class="border-b border-line bg-canvas" aria-labelledby="availability-legend-heading">
      <div class="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        <div class="grid gap-5 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:items-start lg:gap-10">
          <div>
            <h2 id="availability-legend-heading" class="text-h4 font-semibold text-ink">
              {{ t('marketing.features.statusLegendTitle') }}
            </h2>
            <p class="mt-1 max-w-md text-small leading-relaxed text-muted">
              {{ t('marketing.features.statusLegendBody') }}
            </p>
          </div>

          <dl class="grid gap-3 sm:grid-cols-2">
            <div v-for="item in LEGEND" :key="item.label" class="flex items-start gap-2.5">
              <component :is="item.icon" class="mt-0.5 size-4 shrink-0" :class="item.tone" aria-hidden="true" />
              <div class="min-w-0">
                <dt class="text-caption font-semibold text-ink">{{ t(item.label) }}</dt>
                <dd class="mt-0.5 text-caption leading-relaxed text-subtle">{{ t(item.hint) }}</dd>
              </div>
            </div>
          </dl>
        </div>
      </div>
    </section>

    <CapabilityNav
      v-if="groups.length > 0"
      :items="navItems"
      :active-id="activeId"
      @select="scrollToCategory"
    />

    <section class="py-16 md:py-24" :aria-label="t('marketing.features.categoriesLabel')">
      <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div v-if="loading" class="space-y-8" role="status" aria-live="polite">
          <div class="flex items-center justify-center gap-3 text-muted">
            <BaseSpinner size="sm" />
            <span class="text-small">{{ t('state.loading') }}</span>
          </div>
          <div class="space-y-16">
            <div v-for="n in 3" :key="n" class="grid gap-5 lg:grid-cols-2">
              <div class="surface h-32 animate-pulse-soft" />
              <div class="grid gap-4 sm:grid-cols-2">
                <div v-for="m in 2" :key="m" class="surface h-44 animate-pulse-soft" />
              </div>
            </div>
          </div>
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

        <div v-else class="space-y-20 md:space-y-28">
          <CapabilitySection
            v-for="(group, index) in groups"
            :section-id="group.id"
            :key="group.id"
            :title="t(group.titleKey)"
            :body="t(group.bodyKey)"
            :icon="group.icon"
            :features="group.features"
            :index="index"
            :total="groups.length"
          />
        </div>
      </div>
    </section>

    <ConnectedWorkflow />

    <div class="pt-16 md:pt-24">
      <CtaSection
        :title="t('marketing.features.ctaTitle')"
        :body="t('marketing.features.ctaBody')"
        :secondary-label="t('marketing.nav.contact')"
        secondary-to="/contact"
      />
    </div>
  </div>
</template>
