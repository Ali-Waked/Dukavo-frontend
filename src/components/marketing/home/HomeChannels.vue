<script setup lang="ts">
import { CheckCircle2, Globe, MessageCircle, Store } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'

/**
 * The two public-facing surfaces of the platform: the channels a merchant
 * already sells on, and the storefront they can publish themselves.
 *
 * The channel list names only what is implemented. WhatsApp, Instagram and
 * Messenger are labelled early access because the Meta multi-merchant
 * connection is not generally available; SMS is shown as waiting for a
 * gateway, and TikTok/X are not listed at all, so the section never implies a
 * channel that cannot be connected today.
 */

const { t } = useI18n()

const CHANNELS: { nameKey: MessageKey; stateKey: MessageKey }[] = [
  { nameKey: 'marketing.home.channelWhatsapp', stateKey: 'marketing.home.channelEarlyAccess' },
  { nameKey: 'marketing.home.channelInstagram', stateKey: 'marketing.home.channelEarlyAccess' },
  { nameKey: 'marketing.home.channelMessenger', stateKey: 'marketing.home.channelEarlyAccess' },
  { nameKey: 'marketing.home.channelTelegram', stateKey: 'marketing.home.channelReady' },
  { nameKey: 'marketing.home.channelEmail', stateKey: 'marketing.home.channelReady' },
  { nameKey: 'marketing.home.channelSms', stateKey: 'marketing.home.channelPending' },
]

const STOREFRONT_POINTS: MessageKey[] = [
  'marketing.home.storefrontPointCatalogue',
  'marketing.home.storefrontPointCart',
  'marketing.home.storefrontPointCheckout',
  'marketing.home.storefrontPointShipping',
  'marketing.home.storefrontPointTracking',
  'marketing.home.storefrontPointPayments',
]
</script>

<template>
  <section class="border-y border-line bg-surface-2 py-16 md:py-24">
    <div class="mx-auto max-w-6xl px-4 md:px-6">
      <div class="mx-auto max-w-xl text-center" data-aos="fade-up">
        <span
          class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-muted"
        >
          {{ t('marketing.home.channelsEyebrow') }}
        </span>
        <h2 class="mt-4 text-h1 font-semibold tracking-tight text-ink">
          {{ t('marketing.home.channelsTitle') }}
        </h2>
        <p class="mt-3 text-lead text-muted">{{ t('marketing.home.channelsLead') }}</p>
      </div>

      <div class="mt-10 grid gap-5 lg:grid-cols-2">
        <!-- Channels -->
        <article class="surface flex flex-col p-6 md:p-8" data-aos="fade-up">
          <span class="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
            <MessageCircle class="size-5" aria-hidden="true" />
          </span>
          <h3 class="mt-4 text-h3 font-semibold text-ink">{{ t('marketing.home.channelsCardTitle') }}</h3>
          <p class="mt-2 text-body text-muted">{{ t('marketing.home.channelsCardBody') }}</p>

          <ul class="mt-5 grid gap-2 sm:grid-cols-2">
            <li
              v-for="channel in CHANNELS"
              :key="channel.nameKey"
              class="flex items-center justify-between gap-2 rounded-lg border border-line bg-canvas px-3 py-2.5"
            >
              <span class="text-small font-medium text-ink">{{ t(channel.nameKey) }}</span>
              <span
                class="inline-flex items-center gap-1 text-caption"
                :class="channel.stateKey === 'marketing.home.channelReady' ? 'text-success-ink' : 'text-subtle'"
              >
                <CheckCircle2
                  v-if="channel.stateKey === 'marketing.home.channelReady'"
                  class="size-3.5"
                  aria-hidden="true"
                />
                {{ t(channel.stateKey) }}
              </span>
            </li>
          </ul>

          <p class="mt-auto pt-5 text-caption text-subtle">{{ t('marketing.home.channelsNote') }}</p>
        </article>

        <!-- Storefront -->
        <article class="surface flex flex-col p-6 md:p-8" data-aos="fade-up" data-aos-delay="60">
          <span class="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
            <Store class="size-5" aria-hidden="true" />
          </span>
          <h3 class="mt-4 text-h3 font-semibold text-ink">{{ t('marketing.home.storefrontCardTitle') }}</h3>
          <p class="mt-2 text-body text-muted">{{ t('marketing.home.storefrontCardBody') }}</p>

          <ul class="mt-5 space-y-2.5">
            <li
              v-for="point in STOREFRONT_POINTS"
              :key="point"
              class="flex items-start gap-2.5 text-body text-ink"
            >
              <CheckCircle2 class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span>{{ t(point) }}</span>
            </li>
          </ul>

          <p class="mt-auto flex items-start gap-1.5 pt-5 text-caption text-subtle">
            <Globe class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{{ t('marketing.home.storefrontNote') }}</span>
          </p>
        </article>
      </div>
    </div>
  </section>
</template>
