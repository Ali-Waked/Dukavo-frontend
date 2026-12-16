<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Check, CircleMinus, RefreshCw } from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useRegistrationCta } from '@/composables/useRegistrationCta'
import { fetchPublicPricing } from '@/services/marketingService'
import type { PricingPlan } from '@/types/marketing'
import { formatCurrency } from '@/utils/format'

/**
 * Landing plans, from the published plans API only.
 *
 * Honesty rules from the program: a plan without a price says "price not
 * announced" and has no buy button; only a plan the server marks purchasable
 * gets a call to action, and a free plan never asks for payment (the
 * registration wizard decides that, not this page). Server error text is
 * never shown; the visitor gets the generic message and a retry.
 */

const { t } = useI18n()
const { planTarget } = useRegistrationCta()

const plans = ref<PricingPlan[]>([])
const loading = ref(true)
const failed = ref(false)

const sorted = computed(() =>
  plans.value.filter((plan) => plan.active !== false).sort((a, b) => a.sort_order - b.sort_order),
)

onMounted(() => {
  void load()
})
useLocaleRefresh(load)

async function load(): Promise<void> {
  loading.value = true
  failed.value = false
  try {
    plans.value = await fetchPublicPricing()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

function isAvailable(plan: PricingPlan): boolean {
  return plan.price !== null && plan.purchase_available
}

function period(plan: PricingPlan): string {
  if (plan.billing_interval === 'one_time') return t('billing.once')
  if (plan.billing_interval === 'yearly') return t('billing.perYear')
  return t('billing.perMonth')
}
</script>

<template>
  <section id="plans" aria-labelledby="landing-plans-title" class="scroll-mt-24">
    <p class="landing-eyebrow">{{ t('landing.plansEyebrow') }}</p>
    <h2 id="landing-plans-title" class="landing-h2">{{ t('landing.plansTitle') }}</h2>
    <p class="landing-lead">{{ t('landing.plansLead') }}</p>

    <div class="mt-8">
      <div v-if="loading && plans.length === 0" class="grid gap-4 md:grid-cols-3" role="status" :aria-label="t('state.loading')">
        <BaseSkeleton v-for="n in 3" :key="n" class="h-72 rounded-2xl" />
      </div>

      <BaseAlert v-else-if="failed" tone="danger" :title="t('error.title')">
        <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">
          {{ t('action.retry') }}
        </BaseButton>
      </BaseAlert>

      <BaseEmptyState
        v-else-if="sorted.length === 0"
        :icon="CircleMinus"
        :title="t('pricing.emptyTitle')"
        :description="t('pricing.emptyBody')"
      />

      <div v-else class="grid items-stretch gap-4 md:grid-cols-3">
        <article
          v-for="plan in sorted"
          :key="plan.id"
          class="flex flex-col rounded-2xl border bg-surface p-5"
          :class="isAvailable(plan) ? 'border-brand-700 ring-1 ring-brand-ring' : 'border-line'"
        >
          <div class="flex items-center justify-between gap-3">
            <h3 class="text-h3 font-semibold text-ink" dir="auto">{{ plan.name }}</h3>
            <span
              class="rounded-full px-2.5 py-0.5 text-caption font-medium"
              :class="isAvailable(plan) ? 'bg-success-soft text-success-ink' : 'bg-surface-2 text-muted'"
            >
              {{ isAvailable(plan) ? t('landing.planAvailable') : t('landing.planPlanned') }}
            </span>
          </div>

          <!-- Plan text comes from the API and may be untranslated; `dir="auto"` keeps it readable either way. -->
          <p class="mt-4 flex items-baseline gap-1.5">
            <template v-if="plan.price !== null">
              <b class="text-h1 font-semibold tracking-tight text-ink tabular-nums">
                {{ formatCurrency(plan.price, plan.currency) }}
              </b>
              <span class="text-small text-muted">{{ period(plan) }}</span>
            </template>
            <b v-else class="text-body font-semibold text-muted">{{ t('landing.planNoPrice') }}</b>
          </p>

          <p v-if="plan.description" class="mt-3 text-small text-muted" dir="auto">{{ plan.description }}</p>

          <ul v-if="plan.features?.length" class="mt-4 space-y-2 border-t border-line pt-4">
            <li v-for="feature in plan.features" :key="feature" class="flex items-start gap-2 text-small text-ink">
              <Check class="mt-0.5 size-4 shrink-0 text-success-ink" aria-hidden="true" />
              <span dir="auto">{{ feature }}</span>
            </li>
          </ul>

          <BaseButton
            v-if="isAvailable(plan)"
            :to="planTarget(plan.slug, true)"
            variant="dark"
            size="lg"
            block
            class="mt-auto"
          >
            {{ t('landing.planCreateWorkspace') }}
          </BaseButton>
        </article>
      </div>

      <p class="mt-4 text-small text-muted">{{ t('landing.plansNote') }}</p>
    </div>
  </section>
</template>
