<script setup lang="ts">
import { ArrowDown, ArrowRight, Inbox } from '@/components/icons'
import { useI18n } from '@/i18n'
import ChannelGlyph from '../ChannelGlyph.vue'
import { CHANNELS } from '../channels'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 01 — every supported channel feeding one inbox.
 *
 * The channel list is the closed `CHANNELS` set, and the caption repeats that
 * each one still needs its own provider account, so the illustration never
 * promises a connection the product cannot make. Early-access channels carry
 * an "Early access" label instead of the connected dot, and the sample
 * conversations use only generally available channels.
 */
const { t } = useI18n()

const CONVERSATIONS = [
  {
    channel: 'telegram' as const,
    nameKey: 'marketing.home.demoCustomerAhmed' as const,
    messageKey: 'marketing.home.demoMsgJackets' as const,
    time: '09:24',
  },
  {
    channel: 'email' as const,
    nameKey: 'marketing.home.demoCustomerSara' as const,
    messageKey: 'marketing.home.demoMsgWhereIsMyOrder' as const,
    time: '09:31',
  },
  {
    channel: 'telegram' as const,
    nameKey: 'marketing.home.demoCustomerLayla' as const,
    messageKey: 'marketing.home.demoMsgThanks' as const,
    time: '09:46',
  },
]
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualConnectLabel')"
    :note="t('marketing.how.visualConnectNote')"
  >
    <template #badge>
      <span class="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-caption font-medium text-brand-ink">
        {{ t('marketing.how.visualConnectBadge') }}
      </span>
    </template>

    <template #default="{ visible }">
      <div class="connect-visual" :class="{ 'is-visible': visible }">
        <div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.2fr)] sm:items-center">
          <ul class="grid gap-1.5">
            <li
              v-for="(channel, index) in CHANNELS"
              :key="channel.id"
              class="connect-row flex items-center gap-2 rounded-lg border border-line bg-canvas px-2 py-1.5"
              :style="{ '--d': `${index * 60}ms` }"
            >
              <ChannelGlyph :channel="channel.id" size="sm" />
              <span class="min-w-0 truncate text-small font-medium text-ink">
                {{ t(channel.nameKey) }}
              </span>
              <span
                v-if="channel.earlyAccess"
                class="ms-auto shrink-0 rounded-full bg-surface-2 px-1.5 py-0.5 text-caption text-muted"
              >
                {{ t('marketing.home.channelEarlyAccess') }}
              </span>
              <span v-else class="ms-auto size-1.5 shrink-0 rounded-full bg-success" aria-hidden="true" />
            </li>
          </ul>

          <div class="hidden items-center gap-1 sm:flex" aria-hidden="true">
            <span class="connect-line h-px w-7 bg-line-strong" />
            <ArrowRight class="size-4 shrink-0 text-brand-700 rtl:-scale-x-100" />
          </div>
          <div class="flex justify-center sm:hidden" aria-hidden="true">
            <ArrowDown class="size-4 text-brand-700" />
          </div>

          <div class="rounded-xl border border-line bg-canvas p-2.5">
            <div class="flex items-center justify-between gap-2">
              <span class="inline-flex items-center gap-1.5 text-small font-semibold text-ink">
                <Inbox class="size-3.5 text-brand-700" aria-hidden="true" />
                {{ t('marketing.how.heroInbox') }}
              </span>
              <span class="rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-medium text-brand-ink">
                {{ t('marketing.how.heroInboxNew', { count: 3 }) }}
              </span>
            </div>

            <ul class="mt-2 grid gap-1.5">
              <li
                v-for="(conversation, index) in CONVERSATIONS"
                :key="conversation.nameKey"
                class="connect-row flex items-start gap-2 rounded-lg border border-line bg-surface p-2"
                :style="{ '--d': `${240 + index * 80}ms` }"
              >
                <ChannelGlyph :channel="conversation.channel" size="sm" />
                <div class="min-w-0 flex-1">
                  <div class="flex items-center justify-between gap-1">
                    <b class="truncate text-small font-semibold text-ink">{{ t(conversation.nameKey) }}</b>
                    <span class="metric shrink-0 text-caption text-muted">{{ conversation.time }}</span>
                  </div>
                  <p class="truncate text-caption text-muted">{{ t(conversation.messageKey) }}</p>
                </div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.connect-row {
  opacity: 0;
  transform: translateY(6px);
  transition:
    opacity 0.45s var(--ease-out-quart),
    transform 0.45s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.connect-visual.is-visible .connect-row {
  opacity: 1;
  transform: none;
}

.connect-line {
  transform: scaleX(0);
  transition: transform 0.7s var(--ease-out-quart) 0.2s;
}

.connect-visual.is-visible .connect-line {
  transform: scaleX(1);
}

@media (prefers-reduced-motion: reduce) {
  .connect-row {
    opacity: 1;
    transform: none;
    transition: none;
  }

  .connect-line {
    transform: none;
    transition: none;
  }
}
</style>
