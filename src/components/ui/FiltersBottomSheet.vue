<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { X } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseButton from './BaseButton.vue'

/**
 * Mobile-only filter surface.
 *
 * The page owns the filter values: drafts are bound by the caller, and Apply
 * simply commits them. This component only supplies the sheet shell, the
 * active-count hint and the two actions every filter sheet needs.
 */
const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    activeCount?: number
  }>(),
  { title: undefined, activeCount: 0 },
)

const emit = defineEmits<{
  'update:open': [value: boolean]
  apply: []
  reset: []
}>()

const { t } = useI18n()

function close(): void {
  emit('update:open', false)
}

function onKeydown(event: KeyboardEvent): void {
  if (props.open && event.key === 'Escape') {
    event.preventDefault()
    close()
  }
}

watch(
  () => props.open,
  (open) => {
    if (typeof document === 'undefined') return
    document.body.style.overflow = open ? 'hidden' : ''
  },
)

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKeydown)
  if (typeof document !== 'undefined') document.body.style.overflow = ''
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div v-if="open" class="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[2px] md:hidden" @click="close()" />
    </Transition>

    <Transition name="sheet">
      <section
        v-if="open"
        class="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] shadow-2xl md:hidden"
        role="dialog"
        aria-modal="true"
        :aria-label="title ?? t('action.filters')"
      >
        <div class="mx-auto mb-3 h-1 w-10 rounded-full bg-line-strong" aria-hidden="true" />

        <header class="flex items-center justify-between gap-3">
          <h2 class="flex items-center gap-2 text-base font-semibold text-ink">
            {{ title ?? t('action.filters') }}
            <span
              v-if="activeCount > 0"
              class="grid min-w-6 place-items-center rounded-full bg-brand-soft px-1.5 py-0.5 text-caption font-semibold text-brand-ink"
            >
              {{ activeCount }}
            </span>
          </h2>
          <button type="button" class="btn-icon size-11" :aria-label="t('common.close')" @click="close()">
            <X class="size-5" aria-hidden="true" />
          </button>
        </header>

        <div class="mt-4 space-y-4"><slot /></div>

        <footer class="mt-5 flex gap-2 border-t border-line pt-3">
          <BaseButton variant="secondary" class="min-h-11 flex-1" @click="emit('reset')">
            {{ t('action.reset') }}
          </BaseButton>
          <BaseButton class="min-h-11 flex-1" @click="emit('apply'); close()">
            {{ t('action.apply') }}
          </BaseButton>
        </footer>
      </section>
    </Transition>
  </Teleport>
</template>
