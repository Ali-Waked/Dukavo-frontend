<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowDown, ArrowUp, LoaderCircle, Search, X } from '@/components/icons'
import { resolveSearchIcon } from '@/components/search/searchIcon'
import { useI18n } from '@/i18n'
import {
  buildSearchSectionsFor,
  clampActiveIndex,
  flattenSections,
  moveActiveIndex,
  type SearchPaletteItem,
} from '@/lib/searchPalette'
import { useSearchStore } from '@/stores/searchStore'
import type { SearchContext } from '@/types/search'

/**
 * The Universal Search command palette.
 *
 * One component serves the marketing site, the merchant workspace and platform
 * administration. The `context` prop only chooses the route tier; the server
 * still decides which modules, tenants and rows the caller may see.
 *
 * Keyboard is the primary input: Ctrl/Cmd+K toggles, arrows move, Enter opens
 * and Escape closes. The option list is a real listbox so assistive technology
 * announces the same active row the pointer highlights.
 */
const props = defineProps<{
  context: SearchContext
}>()

const store = useSearchStore()
const router = useRouter()
const { t } = useI18n()

const dialog = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const previousFocus = ref<HTMLElement | null>(null)

let debounce: ReturnType<typeof setTimeout> | undefined

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
const shortcut = isMac ? '⌘ K' : 'Ctrl K'

const placeholder = computed(() => {
  if (props.context === 'public') {
    return t('search.publicPlaceholder')
  }

  if (props.context === 'platform') {
    return t('search.platformPlaceholder')
  }

  return t('search.placeholder')
})

const hasQuery = computed(() => store.query.trim() !== '')

const sections = computed(() =>
  buildSearchSectionsFor(store.groups, store.commands, store.query, t('search.quickActions')),
)

const items = computed(() => flattenSections(sections.value))
const indexById = computed(() => new Map(items.value.map((item, index) => [item.id, index])))
const activeItem = computed<SearchPaletteItem | null>(
  () => items.value[store.activeIndex] ?? null,
)
const activeId = computed(() => activeItem.value?.id ?? null)
const showEmpty = computed(
  () => !store.loading && !store.failed && items.value.length === 0,
)

watch(
  () => store.open,
  async (isOpen) => {
    if (isOpen) {
      previousFocus.value = document.activeElement as HTMLElement | null
      await nextTick()
      input.value?.focus()

      if (hasQuery.value) {
        void store.runSearch(store.query)
      } else {
        void store.loadCommands()
      }

      return
    }

    if (debounce) {
      clearTimeout(debounce)
      debounce = undefined
    }

    previousFocus.value?.focus?.()
  },
)

watch(
  () => store.query,
  (value) => {
    if (!store.open) {
      return
    }

    if (debounce) {
      clearTimeout(debounce)
    }

    debounce = setTimeout(() => {
      void store.runSearch(value)
    }, 180)
  },
)

watch(
  () => items.value.length,
  (length) => {
    store.setActiveIndex(clampActiveIndex(store.activeIndex, length))
  },
)

watch(activeId, async (id) => {
  if (!id) {
    return
  }

  await nextTick()
  document.getElementById(`search-option-${id}`)?.scrollIntoView({ block: 'nearest' })
})

function openPalette(): void {
  store.openPalette(props.context)
}

function closePalette(): void {
  store.closePalette()
}

function activate(item: SearchPaletteItem): void {
  const index = indexById.value.get(item.id)

  if (index !== undefined) {
    store.setActiveIndex(index)
  }
}

function navigate(item: SearchPaletteItem): void {
  closePalette()
  void router.push(item.url)
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()

    if (store.open) {
      closePalette()
    } else {
      openPalette()
    }
  }
}

function focusableElements(): HTMLElement[] {
  if (!dialog.value) {
    return []
  }

  return Array.from(
    dialog.value.querySelectorAll<HTMLElement>(
      'input, button, a[href], [tabindex]:not([tabindex="-1"])',
    ),
  ).filter((element) => !element.hasAttribute('disabled'))
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    store.setActiveIndex(moveActiveIndex(store.activeIndex, 1, items.value.length))

    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    store.setActiveIndex(moveActiveIndex(store.activeIndex, -1, items.value.length))

    return
  }

  if (event.key === 'Enter') {
    event.preventDefault()

    if (activeItem.value) {
      navigate(activeItem.value)

      return
    }

    if (hasQuery.value && !store.loading) {
      void store.runSearch(store.query)
    }

    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    closePalette()

    return
  }

  if (event.key === 'Tab') {
    const focusable = focusableElements()
    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    if (!first || !last) {
      return
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKeydown)

  if (debounce) {
    clearTimeout(debounce)
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="store.open"
        class="fixed inset-0 z-[70] overflow-y-auto bg-black/40 p-4 backdrop-blur-sm sm:p-6"
        @click.self="closePalette"
        @keydown="onKeydown"
      >
        <div
          ref="dialog"
          role="dialog"
          aria-modal="true"
          :aria-label="t('search.label')"
          class="mx-auto mt-[6vh] w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl sm:mt-[10vh]"
        >
          <div class="flex items-center gap-3 border-b border-line px-4 py-3">
            <Search class="size-5 shrink-0 text-muted" aria-hidden="true" />

            <input
              ref="input"
              v-model="store.query"
              type="search"
              role="combobox"
              aria-autocomplete="list"
              :aria-expanded="store.open"
              aria-controls="search-palette-results"
              :aria-activedescendant="activeId ? `search-option-${activeId}` : undefined"
              :placeholder="placeholder"
              :aria-label="t('search.label')"
              class="min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-subtle focus:outline-none"
              autocomplete="off"
              spellcheck="false"
            />

            <LoaderCircle
              v-if="store.loading"
              class="size-4 shrink-0 animate-spin text-muted"
              aria-hidden="true"
            />

            <kbd
              v-if="!store.loading"
              class="hidden shrink-0 rounded border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-muted sm:inline-block"
            >
              {{ shortcut }}
            </kbd>

            <button
              type="button"
              class="grid size-8 shrink-0 place-items-center rounded-md text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              :aria-label="t('search.close')"
              @click="closePalette"
            >
              <X class="size-4" aria-hidden="true" />
            </button>
          </div>

          <p class="sr-only" aria-live="polite">
            {{ store.loading ? t('search.loading') : hasQuery ? t('search.results', { count: store.total }) : '' }}
          </p>

          <div
            v-if="store.failed"
            class="px-6 py-10 text-center"
            role="alert"
          >
            <p class="text-sm font-semibold text-ink">{{ t('search.errorTitle') }}</p>
            <p class="mt-1 text-small text-muted">{{ t('search.errorBody') }}</p>
            <button
              type="button"
              class="mt-4 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink transition hover:bg-surface-2"
              @click="store.runSearch(store.query)"
            >
              {{ t('action.retry') }}
            </button>
          </div>

          <div
            v-else-if="showEmpty"
            class="px-6 py-10 text-center"
          >
            <p class="text-sm font-semibold text-ink">{{ t('search.emptyTitle') }}</p>
            <p class="mx-auto mt-1 max-w-sm text-small text-muted">
              {{ t('search.emptyBody') }}
            </p>
          </div>

          <div
            v-else
            id="search-palette-results"
            role="listbox"
            :aria-label="t('search.label')"
            class="max-h-[min(60vh,32rem)] overflow-y-auto overscroll-contain p-2"
          >
            <section
              v-for="section in sections"
              :key="section.key"
              class="mb-1 last:mb-0"
            >
              <div class="flex items-center justify-between px-2.5 pb-1 pt-2">
                <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
                  {{ section.label }}
                </p>
                <span class="text-caption text-subtle">{{ section.items.length }}</span>
              </div>

              <button
                v-for="item in section.items"
                :id="`search-option-${item.id}`"
                :key="item.id"
                type="button"
                role="option"
                :aria-selected="item.id === activeId"
                class="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-start transition-colors"
                :class="
                  item.id === activeId
                    ? 'bg-brand-soft text-brand-ink'
                    : 'text-ink hover:bg-surface-2'
                "
                @mouseenter="activate(item)"
                @click="navigate(item)"
              >
                <span
                  class="grid size-8 shrink-0 place-items-center rounded-lg border border-line bg-surface text-muted"
                  aria-hidden="true"
                >
                  <component :is="resolveSearchIcon(item.icon)" class="size-4" />
                </span>

                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-2">
                    <span class="truncate text-sm font-medium" dir="auto">{{ item.title }}</span>
                    <span
                      v-if="item.badge"
                      class="shrink-0 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-subtle"
                    >
                      {{ item.badge }}
                    </span>
                  </span>
                  <span
                    v-if="item.subtitle || item.description"
                    class="mt-0.5 block truncate text-small text-muted"
                    dir="auto"
                  >
                    {{ item.subtitle || item.description }}
                  </span>
                </span>

                <span
                  v-if="item.id === activeId"
                  class="shrink-0 text-caption text-muted"
                  aria-hidden="true"
                >
                  ↵
                </span>
              </button>
            </section>
          </div>

          <div class="flex items-center justify-between gap-3 border-t border-line px-4 py-2 text-caption text-subtle">
            <span class="flex items-center gap-1.5">
              <ArrowUp class="size-3.5" aria-hidden="true" />
              <ArrowDown class="size-3.5" aria-hidden="true" />
              {{ t('search.navigate') }}
            </span>
            <span class="flex items-center gap-3">
              <span class="hidden items-center gap-1.5 sm:flex">
                <kbd class="rounded border border-line bg-surface-2 px-1 py-0.5 font-semibold">↵</kbd>
                {{ t('search.openResult') }}
              </span>
              <span class="flex items-center gap-1.5">
                <kbd class="rounded border border-line bg-surface-2 px-1 py-0.5 font-semibold">{{ t('search.esc') }}</kbd>
                {{ t('search.close') }}
              </span>
            </span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
