<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown, Search } from '@/components/icons'
import { useDebounce } from '@/composables/useDebounce'
import { useI18n } from '@/i18n'
import type { CountryOption } from '@/types/profile'
import { countryMatches, normalizeCountryOption, type SearchableCountry } from '@/utils/countrySearch'

/**
 * Searchable country picker.
 *
 * The catalogue is server-owned and can hold 250 entries, so a native select
 * would be a long scroll. This is the same listbox pattern as the currency
 * picker: filter by localized name, native name, ISO alpha-2 or dial code;
 * arrow keys, Enter, Escape and touch all work; the list is direction-agnostic
 * because it only uses logical spacing.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    countries: readonly CountryOption[]
    label?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    name?: string
    placeholder?: string
    /** Optional server-backed search. Without it the full catalogue is filtered locally. */
    search?: (query: string) => Promise<readonly CountryOption[]>
  }>(),
  {
    modelValue: null,
    label: undefined,
    hint: undefined,
    error: null,
    required: false,
    disabled: false,
    name: undefined,
    placeholder: undefined,
    search: undefined,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()

const { t } = useI18n()
const id = useId()
const listboxId = `${id}-listbox`
const optionId = (index: number): string => `${id}-option-${index}`

const open = ref(false)
const query = ref('')
const debouncedQuery = useDebounce(query, 200)
const activeIndex = ref(-1)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const listbox = ref<HTMLElement | null>(null)

const remoteResults = ref<CountryOption[] | null>(null)
const searching = ref(false)
const searchError = ref<string | null>(null)
let requestSerial = 0

const isRemoteSearch = computed(
  () => props.search !== undefined && debouncedQuery.value.trim() !== '',
)

const source = computed<readonly SearchableCountry[]>(() =>
  isRemoteSearch.value && remoteResults.value !== null ? remoteResults.value : props.countries,
)

// Resolve the saved value from the full catalogue first: a server search
// returns only a page of matches and must never make the chosen country appear
// empty while the user is typing.
const selected = computed(
  () =>
    props.countries.find((country) => country.iso2 === props.modelValue)
      ?? source.value.find((country) => country.iso2 === props.modelValue)
      ?? null,
)

const filtered = computed(() => {
  const needle = debouncedQuery.value.trim().toLowerCase()

  // Server results are already constrained; re-filtering them locally could
  // drop matches the backend found in a locale the local matcher cannot see.
  if (isRemoteSearch.value) return remoteResults.value ?? []

  const rows = source.value
    .filter((country) => countryMatches(country, needle))
    .map(normalizeCountryOption)

  // Keep the current choice at the top of an unfiltered list, but leave search
  // results in catalogue order so the best match is not displaced.
  if (needle === '' && selected.value) {
    const index = rows.findIndex((country) => country.iso2 === selected.value?.iso2)
    if (index > 0) {
      const [chosen] = rows.splice(index, 1)
      if (chosen) rows.unshift(chosen)
    }
  }

  return rows
})

watch(debouncedQuery, async (needle) => {
  const serial = ++requestSerial
  const term = needle.trim()

  if (!props.search || term === '') {
    remoteResults.value = null
    searchError.value = null
    searching.value = false
    return
  }

  searching.value = true
  searchError.value = null

  try {
    const results = await props.search(term)
    if (serial !== requestSerial) return
    remoteResults.value = results.map(normalizeCountryOption)
  } catch {
    if (serial !== requestSerial) return
    remoteResults.value = []
    searchError.value = t('profile.countrySearchFailed')
  } finally {
    if (serial === requestSerial) searching.value = false
  }
})

const describedBy = computed(() => {
  if (props.error) return `${id}-error`
  if (props.hint) return `${id}-hint`
  return undefined
})

const activeDescendant = computed(() =>
  open.value && activeIndex.value >= 0 && filtered.value[activeIndex.value]
    ? optionId(activeIndex.value)
    : undefined,
)

function focusSearch(): void {
  void nextTick(() => {
    searchInput.value?.focus()
    const index = filtered.value.findIndex((country) => country.iso2 === selected.value?.iso2)
    activeIndex.value = index >= 0 ? index : filtered.value.length > 0 ? 0 : -1
    scrollActiveIntoView()
  })
}

function openList(): void {
  if (props.disabled || open.value) return
  query.value = ''
  open.value = true
}

function closeList(returnFocus = false): void {
  if (!open.value) return
  open.value = false
  query.value = ''
  activeIndex.value = -1
  if (returnFocus) {
    void nextTick(() => trigger.value?.focus())
  }
}

function toggle(): void {
  if (open.value) closeList()
  else openList()
}

function select(country: CountryOption): void {
  emit('update:modelValue', country.iso2)
  closeList(true)
}

function scrollActiveIntoView(): void {
  void nextTick(() => {
    listbox.value
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function move(step: number): void {
  if (filtered.value.length === 0) {
    activeIndex.value = -1
    return
  }

  const next =
    activeIndex.value < 0
      ? step > 0
        ? 0
        : filtered.value.length - 1
      : (activeIndex.value + step + filtered.value.length) % filtered.value.length

  activeIndex.value = next
  scrollActiveIntoView()
}

function onTriggerKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    openList()
    return
  }

  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    openList()
  }
}

function onSearchKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      move(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      move(-1)
      break
    case 'Home':
      event.preventDefault()
      activeIndex.value = filtered.value.length > 0 ? 0 : -1
      scrollActiveIntoView()
      break
    case 'End':
      event.preventDefault()
      activeIndex.value = filtered.value.length - 1
      scrollActiveIntoView()
      break
    case 'Enter': {
      event.preventDefault()
      const country = filtered.value[activeIndex.value]
      if (country) select(country)
      break
    }
    case 'Escape':
      event.preventDefault()
      closeList(true)
      break
    case 'Tab':
      closeList()
      break
  }
}

function onDocumentPointerDown(event: MouseEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) {
    closeList()
  }
}

watch(open, (isOpen) => {
  if (isOpen) focusSearch()
})

watch(filtered, (rows) => {
  if (rows.length === 0) {
    activeIndex.value = -1
    return
  }
  if (activeIndex.value >= rows.length) {
    activeIndex.value = rows.length - 1
  }
})

onMounted(() => document.addEventListener('mousedown', onDocumentPointerDown))
onBeforeUnmount(() => {
  requestSerial++
  document.removeEventListener('mousedown', onDocumentPointerDown)
})
</script>

<template>
  <div ref="root" class="relative space-y-1.5">
    <label v-if="label" :id="`${id}-label`" class="block text-sm font-medium text-ink">
      {{ label }}
      <span v-if="required" class="text-danger" aria-hidden="true">*</span>
    </label>

    <button
      ref="trigger"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-describedby="describedBy"
      :aria-invalid="error ? 'true' : undefined"
      :aria-label="label ? undefined : t('profile.country')"
      :disabled="disabled"
      :name="name"
      class="flex w-full items-center gap-3 rounded-lg border bg-surface px-3 py-2 text-start text-sm text-ink outline-none transition disabled:cursor-not-allowed disabled:bg-inset disabled:text-subtle"
      :class="
        error
          ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/25'
          : 'border-line focus:border-brand focus:ring-2 focus:ring-brand-ring'
      "
      @click="toggle"
      @keydown="onTriggerKeydown"
    >
      <span v-if="selected" class="text-xl leading-none" aria-hidden="true">{{ selected.flag }}</span>
      <span v-else class="grid size-7 shrink-0 place-items-center rounded-md bg-inset text-muted" aria-hidden="true">
        <Search class="size-3.5" />
      </span>

      <span class="min-w-0 flex-1">
        <template v-if="selected">
          <span class="block truncate font-medium text-ink">{{ selected.name }}</span>
          <span class="block text-caption text-subtle">
            {{ selected.iso2 }} · {{ selected.dial_code }}
          </span>
        </template>
        <span v-else class="text-muted">{{ placeholder ?? t('profile.countryPlaceholder') }}</span>
      </span>

      <ChevronDown
        class="size-4 shrink-0 text-muted transition"
        :class="open ? 'rotate-180' : ''"
        aria-hidden="true"
      />
    </button>

    <div
      v-if="open"
      class="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
    >
      <div class="border-b border-line p-2">
        <div class="relative">
          <Search
            class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            ref="searchInput"
            v-model="query"
            type="search"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            :aria-expanded="open"
            :aria-controls="listboxId"
            :aria-activedescendant="activeDescendant"
            :aria-label="t('profile.countrySearch')"
            :placeholder="t('profile.countrySearch')"
            class="block w-full rounded-md border border-line bg-surface py-1.5 pe-3 ps-8 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring"
            @keydown="onSearchKeydown"
          />
          <span v-if="searching" class="absolute end-2 top-1/2 -translate-y-1/2 text-caption text-muted" role="status">
            {{ t('common.loading') }}
          </span>
        </div>
        <p v-if="searchError" class="mt-1 text-small text-danger-ink" role="alert">
          {{ searchError }}
        </p>
      </div>

      <ul
        :id="listboxId"
        ref="listbox"
        role="listbox"
        :aria-label="label ?? t('profile.country')"
        class="max-h-72 overflow-y-auto p-1"
      >
        <li v-if="searching" class="px-3 py-6 text-center text-sm text-muted" role="status">
          {{ t('common.loading') }}
        </li>
        <li v-else-if="filtered.length === 0" class="px-3 py-6 text-center text-sm text-muted">
          {{ t('common.noResults') }}
        </li>

        <li
          v-for="(country, index) in filtered"
          :id="optionId(index)"
          :key="country.iso2"
          role="option"
          :data-index="index"
          :aria-selected="country.iso2 === selected?.iso2"
          class="flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm"
          :class="index === activeIndex ? 'bg-inset text-ink' : 'text-ink hover:bg-inset'"
          @mouseenter="activeIndex = index"
          @click="select(country)"
        >
          <span class="text-xl leading-none" aria-hidden="true">{{ country.flag }}</span>

          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{{ country.name }}</span>
            <span class="block truncate text-caption text-subtle">
              {{ country.iso2 }} · {{ country.dial_code }} · {{ country.currency }}
            </span>
          </span>

          <Check
            v-if="country.iso2 === selected?.iso2"
            class="size-4 shrink-0 text-brand"
            aria-hidden="true"
          />
        </li>
      </ul>
    </div>

    <p v-if="error" :id="`${id}-error`" class="text-small text-danger-ink" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-small text-muted">
      {{ hint }}
    </p>
  </div>
</template>
