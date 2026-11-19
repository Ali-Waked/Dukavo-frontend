<script setup lang="ts">
import { computed } from 'vue'
import {
  AlertCircle,
  Clock,
  MessageCircle,
  Package,
  Search,
  XCircle,
} from '@/components/icons'
import { useI18n } from '@/i18n'

const props = defineProps<{
  active: boolean
  reduced: boolean
}>()

const { t } = useI18n()

interface ChatMessage {
  id: string
  textKey: string
  from: 'customer' | 'merchant'
  time: string
  unread?: boolean
  delay: number
}

const messages: ChatMessage[] = [
  { id: 'm1', textKey: 'marketing.home.compareChat1', from: 'customer', time: '09:12', unread: true, delay: 0 },
  { id: 'm2', textKey: 'marketing.home.compareChat2', from: 'customer', time: '09:18', unread: true, delay: 1 },
  { id: 'm3', textKey: 'marketing.home.compareChat3', from: 'customer', time: '09:41', unread: true, delay: 2 },
  { id: 'm4', textKey: 'marketing.home.compareChat4', from: 'customer', time: '10:05', delay: 3 },
  { id: 'm5', textKey: 'marketing.home.compareChat5', from: 'customer', time: '10:27', unread: true, delay: 4 },
  { id: 'm6', textKey: 'marketing.home.compareChat6', from: 'customer', time: '11:02', delay: 5 },
  { id: 'm7', textKey: 'marketing.home.compareChat7', from: 'customer', time: '11:18', unread: true, delay: 6 },
]

const alerts = computed(() => [
  { id: 'a1', icon: AlertCircle, key: 'marketing.home.compareAlertForgotten', tone: 'danger' },
  { id: 'a2', icon: Package, key: 'marketing.home.compareAlertStock', tone: 'warning' },
  { id: 'a3', icon: Clock, key: 'marketing.home.compareAlertWaiting', tone: 'muted' },
])

function msgStyle(delay: number): Record<string, string> | undefined {
  if (props.reduced) return undefined
  return { '--d': `${delay * 420}ms` }
}
</script>

<template>
  <div class="compare-before-scene relative flex h-full w-full flex-col">
    <!-- phone/chat frame -->
    <div class="relative mx-auto flex w-full max-w-[22rem] min-w-0 flex-1 flex-col overflow-hidden rounded-[1.25rem] border border-line bg-surface shadow-sm">
      <!-- header -->
      <div class="flex items-center gap-3 border-b border-line bg-canvas/80 px-3 py-2.5 backdrop-blur-sm">
        <span class="relative grid size-9 shrink-0 place-items-center rounded-full bg-success-soft text-success-ink ring-1 ring-success/20">
          <MessageCircle class="size-4" aria-hidden="true" />
          <span class="absolute -end-0.5 -top-0.5 grid size-4 place-items-center rounded-full bg-danger text-[10px] font-bold text-white shadow-xs" aria-hidden="true">7</span>
        </span>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold text-ink">{{ t('marketing.home.compareChatHeader') }}</p>
          <p class="text-[0.8125rem] text-muted">{{ t('marketing.home.compareChatSubheader') }}</p>
        </div>
        <span class="inline-flex items-center rounded-full bg-danger-soft px-2 py-0.5 text-[0.75rem] font-semibold text-danger-ink ring-1 ring-danger/15">
          {{ t('marketing.home.compareUnreadBadge') }}
        </span>
      </div>

      <!-- messages -->
      <div class="relative flex-1 space-y-2 overflow-hidden px-3 py-3">
        <div
          v-for="msg in messages"
          :key="msg.id"
          class="msg-bubble flex"
          :class="[msg.from === 'merchant' ? 'justify-end' : 'justify-start', { 'is-show': active || reduced }]"
          :style="msgStyle(msg.delay)"
        >
          <div
            class="relative max-w-[88%] rounded-2xl px-3 py-2 shadow-xs"
            :class="msg.from === 'merchant'
              ? 'rounded-ee-md bg-brand-soft text-brand-ink'
              : 'rounded-es-md border border-line bg-canvas text-ink'"
          >
            <p class="text-[0.8125rem] leading-snug sm:text-sm">{{ t(msg.textKey as any) }}</p>
            <span class="mt-0.5 block text-end text-[0.6875rem] text-subtle">{{ msg.time }}</span>
            <span
              v-if="msg.unread"
              class="absolute -start-1 -top-1 size-2.5 rounded-full bg-danger ring-2 ring-surface"
              :class="{ 'ping-dot': active && !reduced }"
              aria-hidden="true"
            />
          </div>
        </div>

        <!-- floating chaos alerts -->
        <div class="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col gap-1.5">
          <div
            v-for="(alert, i) in alerts"
            :key="alert.id"
            class="chaos-alert flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[0.75rem] shadow-xs backdrop-blur-sm"
            :class="[
              alert.tone === 'danger' ? 'border-danger/20 bg-danger-soft/95 text-danger-ink' : '',
              alert.tone === 'warning' ? 'border-warning/20 bg-warning-soft/95 text-warning-ink' : '',
              alert.tone === 'muted' ? 'border-line bg-surface/95 text-muted' : '',
              { 'is-show': active || reduced, 'drift': active && !reduced },
            ]"
            :style="reduced ? undefined : { '--d': `${(messages.length + i) * 360}ms`, '--drift': `${i * 0.7}s` }"
          >
            <component :is="alert.icon" class="size-3.5 shrink-0" aria-hidden="true" />
            <span class="min-w-0 truncate font-medium">{{ t(alert.key as any) }}</span>
          </div>
        </div>
      </div>

      <!-- footer typing/waiting -->
      <div class="flex items-center justify-between border-t border-line bg-canvas/70 px-3 py-2 text-[0.75rem] text-muted">
        <span class="inline-flex items-center gap-1.5">
          <Search class="size-3.5" aria-hidden="true" />
          {{ t('marketing.home.compareSearching') }}
        </span>
        <span class="inline-flex items-center gap-1 text-danger-ink">
          <XCircle class="size-3.5" aria-hidden="true" />
          {{ t('marketing.home.compareMissed') }}
        </span>
      </div>
    </div>

    <!-- pain points -->
    <ul class="mx-auto mt-3 grid w-full max-w-[22rem] grid-cols-1 gap-1.5 sm:mt-4 sm:grid-cols-2" :aria-label="t('marketing.home.comparePainTitle')">
      <li
        v-for="(key, i) in [
          'marketing.home.comparePain1',
          'marketing.home.comparePain2',
          'marketing.home.comparePain3',
          'marketing.home.comparePain4',
          'marketing.home.comparePain5',
        ]"
        :key="key"
        class="pain-item flex items-start gap-2 rounded-lg border border-line/70 bg-canvas/70 px-2.5 py-1.5 text-[0.8125rem] leading-snug text-muted"
        :class="[{ 'is-show': active || reduced }, i === 4 ? 'sm:col-span-2' : '']"
        :style="reduced ? undefined : { '--d': `${900 + i * 90}ms` }"
      >
        <span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-danger/70" aria-hidden="true" />
        <span>{{ t(key as any) }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.msg-bubble,
.chaos-alert,
.pain-item {
  opacity: 0;
  transform: translateY(8px);
}
.msg-bubble.is-show,
.chaos-alert.is-show,
.pain-item.is-show {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity 420ms var(--ease-out-quart) var(--d, 0ms),
    transform 420ms var(--ease-out-quart) var(--d, 0ms);
}
.ping-dot {
  animation: ping-dot 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;
}
@keyframes ping-dot {
  0% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.45); }
  70% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
  100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
}
.chaos-alert.drift {
  animation: drift 4.5s ease-in-out infinite;
  animation-delay: var(--drift, 0s);
}
@keyframes drift {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-2px); }
}
@media (prefers-reduced-motion: reduce) {
  .msg-bubble,
  .chaos-alert,
  .pain-item {
    opacity: 1;
    transform: none;
    transition: none;
    animation: none;
  }
}
</style>
