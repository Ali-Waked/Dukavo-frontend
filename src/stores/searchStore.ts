import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { fetchCommands, search } from '@/services/searchService'
import { registerTenantCacheInvalidator } from '@/lib/tenantContext'
import type { SearchContext, SearchGroup, SearchHit, SearchMeta } from '@/types/search'

/**
 * Palette state.
 *
 * The store owns the request lifecycle and the raw server answer; the
 * component owns focus, debouncing and navigation. Keeping context here means
 * a refresh always asks the same route tier that was open when the request
 * started, and a late response from a previous query can never replace a newer
 * one.
 */
export const useSearchStore = defineStore('search', () => {
  const open = ref(false)
  const context = ref<SearchContext>('public')
  const query = ref('')
  const groups = ref<SearchGroup[]>([])
  const commands = ref<SearchHit[]>([])
  const loading = ref(false)
  const failed = ref(false)
  const activeIndex = ref(-1)
  const total = ref(0)
  const meta = ref<SearchMeta | null>(null)

  let sequence = 0

  /** Commands are the empty state, so their count is the palette's total. */
  const commandCount = computed(() => commands.value.length)

  function openPalette(next: SearchContext): void {
    if (open.value && context.value !== next) {
      resetResults()
    }

    context.value = next
    open.value = true
  }

  function closePalette(): void {
    open.value = false
    resetResults()
  }

  function resetResults(): void {
    sequence += 1
    query.value = ''
    groups.value = []
    commands.value = []
    loading.value = false
    failed.value = false
    activeIndex.value = -1
    total.value = 0
    meta.value = null
  }

  /** Load every permitted navigation command for the current context. */
  async function loadCommands(): Promise<void> {
    const request = ++sequence

    loading.value = true
    failed.value = false

    try {
      const response = await fetchCommands(context.value)

      if (request !== sequence) {
        return
      }

      commands.value = response.commands
      groups.value = []
      total.value = response.commands.length
      meta.value = null
    } catch {
      if (request === sequence) {
        failed.value = true
      }
    } finally {
      if (request === sequence) {
        loading.value = false
      }
    }
  }

  /** Run a ranked search for `term`, ignoring responses for older queries. */
  async function runSearch(term: string): Promise<void> {
    const trimmed = term.trim()

    if (trimmed === '') {
      await loadCommands()

      return
    }

    const request = ++sequence

    loading.value = true
    failed.value = false

    try {
      const response = await search(context.value, {
        q: trimmed,
        limit: 8,
        includeCommands: true,
      })

      if (request !== sequence || trimmed !== query.value.trim()) {
        return
      }

      groups.value = response.groups
      commands.value = []
      total.value = response.total
      meta.value = response.meta ?? null
    } catch {
      if (request === sequence) {
        failed.value = true
        groups.value = []
        commands.value = []
        total.value = 0
      }
    } finally {
      if (request === sequence) {
        loading.value = false
      }
    }
  }

  function setActiveIndex(index: number): void {
    activeIndex.value = index
  }

  // Command results are permission- and tenant-filtered on the server; keeping
  // them across a switch would show another workspace's navigation and records.
  registerTenantCacheInvalidator(resetResults)

  return {
    open,
    context,
    query,
    groups,
    commands,
    loading,
    failed,
    activeIndex,
    total,
    meta,
    commandCount,
    openPalette,
    closePalette,
    resetResults,
    loadCommands,
    runSearch,
    setActiveIndex,
  }
})
