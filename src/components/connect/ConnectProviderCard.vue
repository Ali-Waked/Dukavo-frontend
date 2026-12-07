<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import {
  ArrowRight,
  Calendar,
  CreditCard,
  HardDrive,
  MessageSquare,
  Share2,
  Sparkles,
  type LucideIcon,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import ConnectStateBadge from '@/components/connect/ConnectStateBadge.vue'
import { availabilityTone, localized } from '@/utils/connect'
import type { ConnectProvider } from '@/types/connect'

/**
 * One marketplace shelf entry.
 *
 * The card reports what the server knows — availability, live state, how many
 * accounts are connected — and never offers a Connect button for a provider
 * that cannot be verified. Opening the card is always safe.
 */
const props = defineProps<{ provider: ConnectProvider }>()

const { t, locale } = useI18n()

const arabic = computed(() => locale.value === 'ar')

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'messages-square': MessageSquare,
  'share-2': Share2,
  sparkles: Sparkles,
  calendar: Calendar,
  'credit-card': CreditCard,
  'hard-drive': HardDrive,
}

const categoryIcon = computed<LucideIcon>(() => CATEGORY_ICONS[props.provider.category_icon] ?? Sparkles)

const name = computed(() => localized(props.provider.name, props.provider.name_ar, arabic.value))
const summary = computed(() => localized(props.provider.summary, props.provider.summary_ar, arabic.value))
const categoryLabel = computed(() =>
  localized(props.provider.category_label, props.provider.category_label_ar, arabic.value),
)
const availabilityLabel = computed(() =>
  localized(props.provider.availability_label, props.provider.availability_label_ar, arabic.value),
)

const capabilities = computed(() =>
  props.provider.capabilities.slice(0, 3).map((capability) => ({
    key: capability.key,
    label: localized(capability.label, capability.label_ar, arabic.value),
  })),
)
</script>

<template>
  <RouterLink
    :to="{ name: 'connect.providers.show', params: { provider: provider.key } }"
    class="surface surface-hover group flex h-full flex-col p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
  >
    <div class="flex items-start gap-3">
      <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted ring-1 ring-line">
        <component :is="categoryIcon" class="size-5" aria-hidden="true" />
      </span>

      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2">
          <h3 class="truncate text-h4 font-semibold text-ink">{{ name }}</h3>
          <BaseBadge v-if="provider.featured" tone="info" size="sm">
            <Sparkles class="size-3" aria-hidden="true" />
            {{ t('connect.featured') }}
          </BaseBadge>
        </div>
        <p class="mt-0.5 text-caption text-subtle">{{ categoryLabel }}</p>
      </div>

      <ArrowRight
        class="mt-1 size-4 shrink-0 text-subtle transition group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
        aria-hidden="true"
      />
    </div>

    <p class="mt-3 line-clamp-2 text-sm text-muted">{{ summary }}</p>

    <div class="mt-3 flex flex-wrap items-center gap-1.5">
      <BaseBadge :tone="availabilityTone(provider.availability)" size="sm">
        {{ availabilityLabel }}
      </BaseBadge>
      <ConnectStateBadge
        :label="provider.state_label"
        :label-ar="provider.state_label_ar"
        :tone="provider.state_tone"
        size="sm"
        dot
      />
    </div>

    <div v-if="capabilities.length > 0" class="mt-3 flex flex-wrap gap-1.5">
      <span
        v-for="capability in capabilities"
        :key="capability.key"
        class="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-muted"
      >
        {{ capability.label }}
      </span>
    </div>

    <div class="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-caption text-subtle">
      <span>{{ t('connect.connectionsCount', { count: provider.connection_count }) }}</span>
      <span v-if="provider.estimated_minutes">
        {{ t('connect.estimatedMinutes', { minutes: provider.estimated_minutes }) }}
      </span>
    </div>
  </RouterLink>
</template>
