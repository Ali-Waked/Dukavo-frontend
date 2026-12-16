<script setup lang="ts">
import type { Component } from 'vue'
import { Bell, Home, MessageCircle, MoreHorizontal, Plus, ShoppingBag } from '@/components/icons'
import HeroOrbs from '@/components/ui/HeroOrbs.vue'
import { useI18n, type MessageKey } from '@/i18n'
import { formatCurrency, formatNumber } from '@/utils/format'

/**
 * A still picture of the app's Today screen (approved landing mockup).
 *
 * It is an illustration with sample data, announced as one image with a
 * descriptive label and captioned as sample data. Nothing here is fetched or
 * clickable, and no figure is presented as a real merchant's number.
 * Statuses reuse the translated order-status labels.
 */

const { t } = useI18n()

/** Sample currency for the illustration only; real screens use the store's. */
const SAMPLE_CURRENCY = 'ILS'

const orders: { name: MessageKey; number: string; minutes: number; total: number; via: MessageKey }[] = [
  { name: 'landing.previewCustomer1', number: 'ORD-1042', minutes: 12, total: 151, via: 'landing.previewViaStore' },
  { name: 'landing.previewCustomer2', number: 'ORD-1041', minutes: 25, total: 104, via: 'landing.previewViaManual' },
  { name: 'landing.previewCustomer3', number: 'ORD-1040', minutes: 40, total: 62, via: 'landing.previewViaStore' },
]

const chips: { label: MessageKey; count: number }[] = [
  { label: 'status.order.pending', count: 2 },
  { label: 'status.order.confirmed', count: 1 },
  { label: 'status.order.processing', count: 2 },
]

const nav: { icon: Component; label: MessageKey }[] = [
  { icon: Home, label: 'landing.previewNavToday' },
  { icon: ShoppingBag, label: 'landing.previewNavOrders' },
  { icon: MessageCircle, label: 'landing.previewNavChats' },
  { icon: MoreHorizontal, label: 'landing.previewNavMore' },
]
</script>

<template>
  <figure class="flex flex-col items-center gap-3">
    <div
      class="phone relative w-[17.5rem] overflow-hidden rounded-[2.25rem] border-[6px] border-hero bg-canvas shadow-xl"
      role="img"
      :aria-label="t('landing.previewAlt')"
    >
      <div aria-hidden="true">
        <!-- Header band -->
        <div class="relative overflow-hidden bg-hero px-4 pt-5 pb-4 text-on-hero">
          <HeroOrbs />
          <div class="relative z-10 flex items-center gap-2.5">
            <span class="grid size-8 place-items-center rounded-full bg-accent-400 text-small font-semibold text-on-accent">
              {{ t('landing.previewName').charAt(0) }}
            </span>
            <div class="min-w-0 flex-1 leading-tight">
              <small class="block text-caption text-hero-muted">{{ t('landing.previewGreeting') }}</small>
              <b class="text-small">{{ t('landing.previewName') }}</b>
            </div>
            <span class="grid size-8 place-items-center rounded-full bg-on-hero/10">
              <Bell class="size-4" />
            </span>
          </div>
          <div class="relative z-10 mt-4 grid grid-cols-2 gap-2">
            <div class="rounded-xl bg-on-hero/8 p-2.5">
              <small class="block text-caption text-hero-muted">{{ t('landing.previewSales') }}</small>
              <b class="tabular-nums text-accent-400">{{ formatCurrency(2480, SAMPLE_CURRENCY, { decimals: 0 }) }}</b>
            </div>
            <div class="rounded-xl bg-on-hero/8 p-2.5">
              <small class="block text-caption text-hero-muted">{{ t('landing.previewOrders') }}</small>
              <b class="tabular-nums">{{ formatNumber(23) }}</b>
            </div>
          </div>
        </div>

        <!-- Body -->
        <div class="space-y-3 px-3 py-3">
          <div class="rounded-xl border border-line bg-surface p-3">
            <span class="rounded-full bg-warning-soft px-2 py-0.5 text-caption font-medium text-warning-ink">
              {{ t('landing.previewNeed') }}
            </span>
            <p class="mt-2 text-small font-semibold text-ink">{{ t('landing.previewNeedTitle') }}</p>
            <p class="text-caption text-muted">{{ t('landing.previewNeedBody') }}</p>
            <span class="mt-2 inline-flex rounded-lg bg-accent-400 px-2.5 py-1 text-caption font-semibold text-on-accent">
              {{ t('landing.previewReview') }}
            </span>
          </div>

          <div class="flex items-center justify-between text-caption">
            <b class="text-ink">{{ t('landing.previewOrdersHeading') }}</b>
            <span class="text-brand-ink">{{ t('landing.previewAllOrders') }}</span>
          </div>

          <div class="flex gap-1.5 overflow-hidden">
            <span
              v-for="(chip, index) in chips"
              :key="chip.label"
              class="inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-caption"
              :class="index === 0 ? 'border-brand-700 bg-brand-soft text-brand-ink' : 'border-line bg-surface text-muted'"
            >
              {{ t(chip.label) }}
              <span class="tabular-nums">{{ formatNumber(chip.count) }}</span>
            </span>
          </div>

          <ul class="divide-y divide-line rounded-xl border border-line bg-surface">
            <li v-for="order in orders" :key="order.number" class="flex items-center gap-2 px-2.5 py-2">
              <span class="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-caption font-semibold text-brand-ink">
                {{ t(order.name).charAt(0) }}
              </span>
              <span class="min-w-0 flex-1 leading-tight">
                <b class="block truncate text-caption text-ink">{{ t(order.name) }}</b>
                <small class="block truncate text-[0.6875rem] text-muted">
                  <bdi dir="ltr">{{ order.number }}</bdi> · {{ t('landing.previewMinutesAgo', { count: order.minutes }) }}
                </small>
              </span>
              <span class="text-end leading-tight">
                <b class="block text-caption tabular-nums text-ink">{{ formatCurrency(order.total, SAMPLE_CURRENCY, { decimals: 0 }) }}</b>
                <small class="text-[0.6875rem] text-muted">{{ t(order.via) }}</small>
              </span>
            </li>
          </ul>
        </div>

        <!-- Bottom bar -->
        <div class="flex items-center justify-around border-t border-line bg-surface px-2 pt-2 pb-3">
          <template v-for="(item, index) in nav" :key="item.label">
            <span
              v-if="index === 2"
              class="grid size-10 -translate-y-3 place-items-center rounded-full bg-accent-400 text-on-accent"
            >
              <Plus class="size-5" />
            </span>
            <span class="flex flex-col items-center gap-0.5 text-[0.625rem]" :class="index === 0 ? 'text-brand-ink' : 'text-muted'">
              <component :is="item.icon" class="size-4" />
              {{ t(item.label) }}
            </span>
          </template>
        </div>
      </div>
    </div>
    <figcaption class="inline-flex items-center gap-1.5 text-caption text-muted">
      <span class="size-1.5 rounded-full bg-accent-500" aria-hidden="true" />
      {{ t('landing.previewCaption') }}
    </figcaption>
  </figure>
</template>
