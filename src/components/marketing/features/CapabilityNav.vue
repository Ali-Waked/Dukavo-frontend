<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { LucideIcon } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * The capability-area jump bar.
 *
 * Desktop: sticky under the site header, with the current area highlighted as
 * the visitor scrolls. Mobile: the same controls become a horizontal strip —
 * it scrolls within itself, never widening the page, and keeps the active pill
 * in view without stealing the page's vertical scroll position.
 */
const props = defineProps<{
  items: Array<{ id: string; label: string; icon: LucideIcon }>
  activeId: string
}>()

const emit = defineEmits<{ select: [id: string] }>()

const { t } = useI18n()

const activeEl = ref<HTMLElement | null>(null)

function select(id: string): void {
  emit('select', id)
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function setActiveRef(el: unknown): void {
  activeEl.value = el instanceof HTMLElement ? el : null
}

watch(
  () => props.activeId,
  async () => {
    if (typeof window === 'undefined' || window.innerWidth >= 768) return
    await nextTick()
    activeEl.value?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  },
)
</script>

<template>
  <div class="sticky top-16 z-30 border-b border-line bg-surface/95 backdrop-blur">
    <nav
      class="capability-nav mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 py-2.5 sm:px-6 lg:px-8"
      :aria-label="t('marketing.features.navLabel')"
    >
      <button
        v-for="item in items"
        :key="item.id"
        :ref="(el) => (item.id === activeId ? setActiveRef(el) : undefined)"
        type="button"
        class="inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-small font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        :class="
          item.id === activeId
            ? 'bg-brand-700 text-white shadow-xs'
            : 'text-muted hover:bg-surface-2 hover:text-ink'
        "
        :aria-current="item.id === activeId ? 'true' : undefined"
        @click="select(item.id)"
      >
        <component :is="item.icon" class="size-4 shrink-0" aria-hidden="true" />
        {{ item.label }}
      </button>
    </nav>
  </div>
</template>

<style scoped>
/* The strip scrolls; its own scrollbar would only add noise. */
.capability-nav {
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.capability-nav::-webkit-scrollbar {
  display: none;
}
</style>
