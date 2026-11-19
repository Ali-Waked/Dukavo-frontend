<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { Check, CheckCircle2, ChevronDown } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { RegistrationPlan } from '@/types/registration'

/**
 * Radio-card pattern for plan selection.
 *
 * Plan names, descriptions and feature lines come from the server in the
 * active request language, so this component never concatenates two languages
 * inside one string. Badges and the details toggle are localised here.
 * Growth and Pro remain visibly disabled without a heavy "locked" treatment.
 */

const props = defineProps<{
  plan: RegistrationPlan
  selected: boolean
  selectable: boolean
  priceLabel: string
  intervalLabel?: string
}>()

const emit = defineEmits<{ select: [slug: string] }>()

const { t } = useI18n()
const expanded = ref(false)

const features = computed(() => props.plan.features ?? [])
const visibleFeatures = computed(() => (expanded.value ? features.value : features.value.slice(0, 3)))
const hasMore = computed(() => features.value.length > 3)

const badge = computed(() => {
  if (props.plan.price === null) return t('auth.plan.comingSoon')
  if (props.plan.price <= 0) return t('auth.plan.availableNow')
  return props.selectable ? t('auth.plan.availableNow') : t('auth.plan.comingSoon')
})
</script>

<template>
  <div
    class="plan-card relative rounded-2xl border p-4 transition duration-200"
    :class="[
      selected
        ? 'border-brand-700 bg-brand-soft/60 shadow-[0_0_0_1px_var(--brand-ring)]'
        : selectable
          ? 'border-line bg-surface hover:border-brand-500 hover:shadow-md'
          : 'border-line bg-surface/50 opacity-70',
    ]"
  >
    <button
      type="button"
      role="radio"
      :aria-checked="selected"
      :aria-label="t('auth.plan.select', { name: plan.name })"
      :disabled="!selectable"
      class="flex w-full flex-col gap-2 text-start outline-none disabled:cursor-not-allowed"
      @click="emit('select', plan.slug)"
    >
      <span class="flex items-start justify-between gap-2">
        <span class="text-base font-semibold text-ink">{{ plan.name }}</span>
        <CheckCircle2 v-if="selected" class="size-5 shrink-0 text-brand-ink" aria-hidden="true" />
      </span>

      <span class="flex flex-wrap items-center gap-2">
        <span class="text-lg font-bold text-ink">{{ priceLabel }}</span>
        <span v-if="intervalLabel" class="text-caption text-muted">{{ intervalLabel }}</span>
        <span
          class="rounded-full px-2 py-0.5 text-caption font-semibold"
          :class="
            plan.price !== null && plan.price <= 0
              ? 'bg-success-soft text-success-ink'
              : 'bg-surface-3 text-muted'
          "
        >
          {{ badge }}
        </span>
      </span>

      <span v-if="plan.description" class="text-small leading-5 text-muted">
        {{ plan.description }}
      </span>

      <span v-if="features.length" class="mt-1 grid gap-1.5">
        <span v-for="feature in visibleFeatures" :key="feature" class="flex items-start gap-2 text-small text-muted">
          <Check class="mt-0.5 size-3.5 shrink-0 text-brand-ink" :stroke-width="2.5" aria-hidden="true" />
          <span>{{ feature }}</span>
        </span>
      </span>
      <span v-else class="text-small text-subtle">{{ t('auth.plan.noFeatures') }}</span>
    </button>

    <button
      v-if="hasMore"
      type="button"
      class="mt-3 inline-flex min-h-11 items-center gap-1 text-small font-semibold text-brand-ink underline-offset-4 hover:underline"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ expanded ? t('auth.plan.detailsHide') : t('auth.plan.detailsShow') }}
      <ChevronDown class="size-3.5 transition" :class="expanded ? 'rotate-180' : ''" aria-hidden="true" />
    </button>

    <RouterLink
      v-if="!selectable"
      :to="{ name: 'marketing.contact', query: { plan: plan.slug } }"
      class="mt-2 inline-flex min-h-11 items-center text-small font-semibold text-brand-ink underline-offset-4 hover:underline"
    >
      {{ t('registrationStatus.contactSupport') }}
    </RouterLink>
  </div>
</template>
