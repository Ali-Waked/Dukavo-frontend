<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { FolderTree, LoaderCircle, Search, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import { searchHelp, searchPublicHelp } from '@/services/helpService'
import type { HelpCategorySummary, HelpArticleSummary } from '@/types/help'

/**
 * Help Center type-ahead search.
 *
 * Results arrive from the server — which is what makes the box honest on
 * every axis that matters: it searches the reader's language in both copy
 * directions, respects the viewer's visibility tier, and never ships the
 * article corpus into the browser. Two flat result lists are rendered as one
 * ARIA listbox of real links; the keyboard walks them exactly like a mouse
 * would.
 *
 * The search endpoint is rate-limited (30/min per visitor), so typing is
 * debounced and only terms of at least two characters are sent.
 */

const props = withDefaults(
  defineProps<{
    /** Which half of the reader API to search: the public or the signed-in tier. */
    authenticated?: boolean
    /** Route base for result links, e.g. `/help` or `/support`. */
    basePath?: string
    placeholder?: string
    label?: string
    size?: 'md' | 'lg'
    /** A term to start from, e.g. `?q=products` deep-linked from a workspace screen. */
    initialQuery?: string
  }>(),
  {
    authenticated: false,
    basePath: '/help',
    placeholder: undefined,
    label: undefined,
    size: 'md',
    initialQuery: undefined,
  },
)

const { t } = useI18n()
const router = useRouter()
const id = useId()
const listboxId = `${id}-listbox`

const root = ref<HTMLElement | null>(null)
const query = ref('')
const open = ref(false)
const loading = ref(false)
const failed = ref(false)
const articles = ref<HelpArticleSummary[]>([])
const categories = ref<HelpCategorySummary[]>([])
const activeIndex = ref(-1)

let debounce: ReturnType<typeof setTimeout> | null = null
let requestId = 0

interface ResultRow {
  kind: 'article' | 'category'
  slug: string
  title: string
  detail: string | null
}

const rows = computed<ResultRow[]>(() => [
  ...categories.value.map(
    (category): ResultRow => ({
      kind: 'category',
      slug: category.slug,
      title: category.name,
      detail: t('help.searchCategory', { count: category.article_count }),
    }),
  ),
  ...articles.value.map(
    (article): ResultRow => ({
      kind: 'article',
      slug: article.localized_slug,
      title: article.title,
      detail: article.excerpt,
    }),
  ),
])

const hasResults = computed(() => rows.value.length > 0)
const trimmed = computed(() => query.value.trim())
const canQuery = computed(() => trimmed.value.length >= 2)

const activeRow = computed(() =>
  open.value && activeIndex.value >= 0 ? (rows.value[activeIndex.value] ?? null) : null,
)

const rowHref = (row: ResultRow): string =>
  `${props.basePath}/${row.kind === 'category' ? 'categories' : 'articles'}/${row.slug}`

function clearDebounce(): void {
  if (debounce !== null) {
    clearTimeout(debounce)
    debounce = null
  }
}

async function run(): Promise<void> {
  if (!canQuery.value) {
    articles.value = []
    categories.value = []
    loading.value = false
    return
  }

  const current = ++requestId
  loading.value = true
  failed.value = false

  try {
    const result = props.authenticated
      ? await searchHelp({ q: trimmed.value })
      : await searchPublicHelp({ q: trimmed.value })
    if (current !== requestId) return
    articles.value = result.articles
    categories.value = result.categories
  } catch {
    if (current !== requestId) return
    failed.value = true
    articles.value = []
    categories.value = []
  } finally {
    if (current === requestId) loading.value = false
  }
}

function schedule(): void {
  clearDebounce()
  debounce = setTimeout(() => {
    void run()
  }, 250)
}

function close(): void {
  open.value = false
  activeIndex.value = -1
  clearDebounce()
}

function reset(): void {
  query.value = ''
  articles.value = []
  categories.value = []
  activeIndex.value = -1
  loading.value = false
  failed.value = false
}

function go(row: ResultRow): void {
  close()
  void router.push(rowHref(row))
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    close()
    return
  }

  if (!open.value || !hasResults.value) return

  if (event.key === 'ArrowDown') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % rows.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + rows.value.length) % rows.value.length
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const row = activeRow.value ?? rows.value[0]
    if (row) go(row)
  }
}

watch(query, (value) => {
  open.value = value.trim().length >= 2
  activeIndex.value = -1
  schedule()
})

function onDocumentPointerDown(event: MouseEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) {
    close()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)

  // A deep link (`/support?q=products`) pre-fills the term; the `query`
  // watcher opens the dropdown and fires the debounced search, so the
  // reader lands on live results instead of an empty box.
  if (typeof props.initialQuery === 'string' && props.initialQuery !== '') {
    query.value = props.initialQuery
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  clearDebounce()
})
</script>

<template>
  <div ref="root" class="relative">
    <div class="relative">
      <Search
        class="pointer-events-none absolute inset-y-0 start-4 my-auto size-4.5 text-subtle"
        aria-hidden="true"
      />
      <input
        v-model="query"
        type="search"
        role="combobox"
        :aria-expanded="open"
        :aria-controls="listboxId"
        :aria-label="label ?? t('help.searchLabel')"
        :placeholder="placeholder ?? t('help.searchArticlesPlaceholder')"
        class="w-full rounded-xl border border-line bg-surface text-ink placeholder:text-subtle transition focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-soft"
        :class="size === 'lg' ? 'py-3.5 ps-11 pe-11 text-base' : 'py-2.5 ps-10 pe-10 text-small'"
        autocomplete="off"
        @keydown="onKeydown"
      />
      <span v-if="loading" class="absolute inset-y-0 end-3.5 my-auto flex items-center">
        <LoaderCircle class="size-4 animate-spin text-muted" aria-hidden="true" />
      </span>
      <button
        v-else-if="query"
        type="button"
        class="absolute inset-y-0 end-3 my-auto flex items-center rounded p-1 text-subtle transition hover:text-ink"
        :aria-label="t('help.clearSearch')"
        @click="reset"
      >
        <X class="size-4" aria-hidden="true" />
      </button>
    </div>

    <ul
      v-if="open"
      :id="listboxId"
      role="listbox"
      class="absolute z-30 mt-2 max-h-96 w-full overflow-auto rounded-xl border border-line bg-surface p-1.5 shadow-xl shadow-ink/5"
    >
      <li v-if="failed" class="px-3 py-4 text-small text-muted" role="option" aria-disabled="true">
        {{ t('help.searchFailed') }}
      </li>
      <li
        v-else-if="loading && !hasResults"
        class="px-3 py-4 text-small text-muted"
        role="option"
        aria-disabled="true"
      >
        {{ t('state.loading') }}
      </li>
      <li v-else-if="!hasResults" class="px-3 py-4" role="option" aria-disabled="true">
        <p class="text-small font-medium text-ink">{{ t('help.noResultsTitle') }}</p>
        <p class="mt-1 text-small text-muted">{{ t('help.searchSuggestContact') }}</p>
      </li>
      <template v-else>
        <li v-for="(row, index) in rows" :key="`${row.kind}-${row.slug}`" role="none">
          <a
            role="option"
            :aria-selected="index === activeIndex"
            :href="rowHref(row)"
            class="flex items-start gap-3 rounded-lg px-3 py-2.5 transition"
            :class="index === activeIndex ? 'bg-surface-2' : 'hover:bg-surface-2'"
            @click.prevent="go(row)"
          >
            <component
              :is="row.kind === 'category' ? FolderTree : Search"
              class="mt-0.5 size-4 shrink-0 text-brand-ink"
              aria-hidden="true"
            />
            <span class="min-w-0">
              <span class="block truncate text-small font-medium text-ink">{{ row.title }}</span>
              <span v-if="row.detail" class="mt-0.5 block truncate text-small text-muted">
                {{ row.detail }}
              </span>
            </span>
          </a>
        </li>
      </template>
    </ul>
  </div>
</template>
