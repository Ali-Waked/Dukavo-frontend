<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, Search, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import { buildSettingsSearchIndex, searchSettings } from '@/lib/settingsSearch'
import type { SettingsSearchResult } from '@/lib/settingsSearch'
import { useSettingsStore } from '@/stores/settingsStore'

/**
 * Global search across the configuration catalogue.
 *
 * Results are built from the same catalogue the section forms render, so this
 * is a navigation aid rather than a second source of truth. Selecting a row
 * opens the owning section and focuses the field through a fragment; the
 * section page scrolls to it and flashes a ring around the matching control.
 *
 * Both locales are indexed. Arabic search terms work while the interface is in
 * English, and English terms work in Arabic.
 */

withDefaults(
  defineProps<{
    /** Tighter control used inside the settings rail. */
    compact?: boolean
    placeholder?: string
  }>(),
  { compact: false, placeholder: undefined },
)

const { t, locale } = useI18n()
const router = useRouter()
const store = useSettingsStore()

const query = ref('')
const open = ref(false)
const activeIndex = ref(-1)
const container = ref<HTMLElement | null>(null)

// The rail and the hub hero each render a search box. Unique ids keep their
// combobox/listbox labelling valid when both are on the same page.
const uid = useId()
const listId = `settings-search-results-${uid}`
const optionId = (position: number): string => `settings-search-option-${uid}-${position}`

const index = computed(() => buildSettingsSearchIndex(store.categories))

const results = computed(() =>
  searchSettings(index.value, query.value, locale.value === 'ar' ? 'ar' : 'en', 12),
)

const showPanel = computed(() => open.value && query.value.trim().length > 0)

function onInput(): void {
  open.value = true
  activeIndex.value = results.value.length > 0 ? 0 : -1
}

function clear(): void {
  query.value = ''
  open.value = false
  activeIndex.value = -1
}

function select(result: SettingsSearchResult): void {
  const destination = result.hash ? { path: result.route, hash: result.hash } : { path: result.route }

  query.value = ''
  open.value = false
  activeIndex.value = -1

  void router.push(destination)
}

function move(direction: 1 | -1): void {
  if (results.value.length === 0) return

  open.value = true
  activeIndex.value =
    (activeIndex.value + direction + results.value.length) % results.value.length

  void nextTick(() => {
    document
      .getElementById(optionId(activeIndex.value))
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    move(1)
    return
  }

  if (event.key === 'ArrowUp') {
    event.preventDefault()
    move(-1)
    return
  }

  if (event.key === 'Enter') {
    const result = results.value[activeIndex.value] ?? results.value[0]
    if (result) {
      event.preventDefault()
      select(result)
    }
    return
  }

  if (event.key === 'Escape') {
    event.preventDefault()
    if (query.value.length > 0) {
      clear()
    } else {
      open.value = false
    }
  }
}

function onFocusOut(event: FocusEvent): void {
  const next = event.relatedTarget as Node | null

  if (next && container.value?.contains(next)) {
    return
  }

  open.value = false
  activeIndex.value = -1
}
</script>

<template>
  <div ref="container" class="relative" @focusout="onFocusOut">
    <label class="block">
      <span class="sr-only">{{ t('platformSettings.search.label') }}</span>
      <span class="relative block">
        <Search
          class="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-subtle"
          aria-hidden="true"
        />
        <input
          v-model="query"
          type="search"
          role="combobox"
          autocomplete="off"
          :aria-expanded="showPanel"
          :aria-controls="listId"
          :aria-activedescendant="
            showPanel && activeIndex >= 0 ? optionId(activeIndex) : undefined
          "
          :placeholder="placeholder ?? t('platformSettings.search.placeholder')"
          class="w-full rounded-lg border border-line bg-surface text-ink shadow-xs placeholder:text-subtle focus-ring"
          :class="compact ? 'py-2 pe-9 ps-9 text-small' : 'py-2.5 pe-10 ps-10 text-body'"
          @focus="onInput"
          @input="onInput"
          @keydown="onKeydown"
        />
        <button
          v-if="query.length > 0"
          type="button"
          class="absolute inset-y-0 end-2 my-auto flex size-6 items-center justify-center rounded-md text-subtle transition-colors hover:bg-surface-2 hover:text-ink focus-ring"
          :aria-label="t('platformSettings.search.clear')"
          @click="clear"
        >
          <X class="size-3.5" aria-hidden="true" />
        </button>
      </span>
    </label>

    <div
      v-if="showPanel"
      :id="listId"
      class="absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
      role="listbox"
      :aria-label="t('platformSettings.search.results')"
    >
      <p
        v-if="results.length > 0"
        class="border-b border-line bg-surface-2 px-3 py-2 text-caption text-muted"
      >
        {{ t('platformSettings.search.resultCount', { count: results.length }) }}
      </p>

      <p v-if="results.length === 0" class="px-4 py-5 text-small text-muted">
        {{ t('platformSettings.search.noResults', { query: query.trim() }) }}
        <span class="mt-1 block text-caption text-subtle">
          {{ t('platformSettings.search.noResultsHint') }}
        </span>
      </p>

      <ul v-else class="max-h-80 overflow-y-auto py-1">
        <li v-for="(result, position) in results" :key="result.key">
          <button
            :id="optionId(position)"
            type="button"
            role="option"
            :aria-selected="position === activeIndex"
            class="flex w-full items-start gap-3 px-3 py-2.5 text-start transition-colors"
            :class="position === activeIndex ? 'bg-brand-soft text-brand-ink' : 'hover:bg-surface-2'"
            @mousedown.prevent="select(result)"
            @mouseenter="activeIndex = position"
          >
            <span class="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-subtle">
              <Search class="size-3.5" aria-hidden="true" />
            </span>
            <span class="min-w-0 flex-1">
              <span class="flex flex-wrap items-center gap-2">
                <span class="truncate text-small font-medium text-ink">{{ result.displayLabel }}</span>
                <span class="rounded bg-surface-2 px-1.5 py-0.5 text-caption text-muted">
                  {{ result.displayCategory }}
                </span>
              </span>
              <span class="mt-0.5 block truncate text-caption text-muted">
                {{ result.displayDescription }}
              </span>
            </span>
            <ArrowRight class="mt-1 size-3.5 shrink-0 text-subtle rtl:rotate-180" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
