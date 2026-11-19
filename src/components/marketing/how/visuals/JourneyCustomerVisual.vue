<script setup lang="ts">
import { CheckCircle2, MapPin, MessageCircle, ShoppingCart } from '@/components/icons'
import { useI18n } from '@/i18n'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 02 — one customer record across chat, order and address.
 *
 * The counts are sample data, not a claim about the visitor's account; the
 * point is the shape of the record, which is what the step copy explains.
 */
const { t } = useI18n()

const STATS = [
  { labelKey: 'marketing.how.visualCustomerOrders', value: '12' },
  { labelKey: 'marketing.how.visualCustomerAddresses', value: '2' },
  { labelKey: 'marketing.how.visualCustomerChats', value: '8' },
] as const

const ACTIVITY = [
  {
    icon: ShoppingCart,
    labelKey: 'marketing.how.visualCustomerOrder',
    metaKey: 'status.order.delivered',
  },
  {
    icon: MessageCircle,
    labelKey: 'marketing.home.demoMsgWhereIsMyOrder',
    metaKey: 'marketing.home.demoWhatsapp',
  },
  {
    icon: MapPin,
    labelKey: 'marketing.how.visualCustomerAddress',
    metaKey: 'marketing.how.visualCustomerCity',
  },
] as const
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualCustomerLabel')"
    :note="t('marketing.how.visualCustomerNote')"
  >
    <template #badge>
      <span class="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success-ink">
        <CheckCircle2 class="size-3" aria-hidden="true" />
        {{ t('marketing.how.visualCustomerRepeat') }}
      </span>
    </template>

    <template #default="{ visible }">
      <div class="customer-visual" :class="{ 'is-visible': visible }">
        <div class="customer-row rounded-xl border border-line bg-canvas p-3" style="--d: 0ms">
          <div class="flex items-center gap-3">
            <span class="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft text-small font-semibold text-brand-ink ring-1 ring-brand-ring">
              A
            </span>
            <div class="min-w-0">
              <p class="truncate text-small font-semibold text-ink">
                {{ t('marketing.home.demoCustomerAhmed') }}
              </p>
              <p class="truncate text-caption text-muted">
                {{ t('marketing.home.demoWhatsapp') }} · {{ t('marketing.home.channelInstagram') }}
              </p>
            </div>
            <span class="ms-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-caption font-medium text-success-ink ring-1 ring-success-border">
              <CheckCircle2 class="size-3" aria-hidden="true" />
              {{ t('marketing.home.demoIdentified') }}
            </span>
          </div>

          <dl class="mt-3 grid grid-cols-3 gap-2">
            <div
              v-for="stat in STATS"
              :key="stat.labelKey"
              class="rounded-lg bg-surface p-2 text-center ring-1 ring-line"
            >
              <dt class="text-caption text-muted">{{ t(stat.labelKey) }}</dt>
              <dd class="metric mt-0.5 text-h3 font-semibold text-ink">{{ stat.value }}</dd>
            </div>
          </dl>
        </div>

        <div class="customer-row mt-2 rounded-xl border border-line bg-surface p-2.5" style="--d: 140ms">
          <p class="text-caption font-semibold tracking-[0.1em] text-muted uppercase">
            {{ t('marketing.how.visualCustomerActivity') }}
          </p>
          <ul class="mt-1.5 grid gap-1">
            <li
              v-for="item in ACTIVITY"
              :key="item.labelKey"
              class="flex items-center gap-2 rounded-lg px-1 py-1"
            >
              <component :is="item.icon" class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
              <span class="min-w-0 flex-1 truncate text-caption text-ink">{{ t(item.labelKey) }}</span>
              <span class="shrink-0 text-caption text-muted">{{ t(item.metaKey) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.customer-row {
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.5s var(--ease-out-quart),
    transform 0.5s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.customer-visual.is-visible .customer-row {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .customer-row {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
