<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, MapPin, Search, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import { fetchCities } from '@/services/profileService'
import { ApiError } from '@/lib/axiosClient'

/**
 * Searchable city field with manual entry.
 *
 * Cities are suggestions, not an address database: the input always emits the
 * typed value, so a person whose city is missing is never blocked. Suggestions
 * follow the selected country and are queried on the server, which keeps the
 * 139k-row catalogue out of the browser bundle.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    countryCode?: string | null
    label?: string
    hint?: string
    error?: string | null
    disabled?: boolean
    name?: string
    placeholder?: string
  }>(),
  {
    modelValue: null,
    countryCode: null,
    label: undefined,
    hint: undefined,
    error: null,
    disabled: false,
    name: undefined,
    placeholder: undefined,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useI18n()
const id = useId()
const listboxId = `${id}-listbox`
const optionId = (index: number): string => `${id}-option-${index}`

const root = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const listbox = ref<HTMLElement | null>(null)

const open = ref(false)
const loading = ref(false)
const failed = ref(false)
const cities = ref<string[]>([])
const activeIndex = ref(-1)
let debounce: ReturnType<typeof setTimeout> | null = null
let requestId = 0

const search = computed(() => (props.modelValue ?? '').trim())
const canSearch = computed(() => Boolean(props.countryCode))

const describedBy = computed(() => {
  if (props.error) return `${id}-error`
  if (props.hint) return `${id}-hint`
  return undefined
})

const activeDescendant = computed(() =>
  open.value && activeIndex.value >= 0 && cities.value[activeIndex.value]
    ? optionId(activeIndex.value)
    : undefined,
)

function clearDebounce(): void {
  if (debounce !== null) {
    clearTimeout(debounce)
    debounce = null
  }
}

async function load(query: string): Promise<void> {
  if (!props.countryCode) {
    cities.value = []
    return
  }

  const current = ++requestId
  loading.value = true
  failed.value = false

  try {
    const result = await fetchCities(props.countryCode, query, 30)
    if (current !== requestId) return
    cities.value = result.cities
  } catch (error) {
    if (current !== requestId) return
    failed.value = error instanceof ApiError && !error.isNetworkError
    cities.value = []
  } finally {
    if (current === requestId) loading.value = false
  }
}

function scheduleLoad(query: string): void {
  clearDebounce()
  debounce = setTimeout(() => {
    void load(query)
  }, 250)
}

function reveal(): void {
  if (props.disabled || !canSearch.value) return
  open.value = true
  void load(search.value)
}

function close(): void {
  open.value = false
  activeIndex.value = -1
  clearDebounce()
}

function onInput(event: Event): void {
  const value = (event.target as HTMLInputElement).value
  emit('update:modelValue', value)
  open.value = true
  activeIndex.value = -1
  scheduleLoad(value.trim())
}

function select(city: string): void {
  emit('update:modelValue', city)
  close()
  void nextTick(() => input.value?.focus())
}

function scrollActiveIntoView(): void {
  void nextTick(() => {
    listbox.value
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function move(step: number): void {
  if (cities.value.length === 0) {
    activeIndex.value = -1
    return
  }

  const next =
    activeIndex.value < 0
      ? step > 0
        ? 0
        : cities.value.length - 1
      : (activeIndex.value + step + cities.value.length) % cities.value.length

  activeIndex.value = next
  scrollActiveIntoView()
}

function onKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      if (!open.value) reveal()
      else move(1)
      break
    case 'ArrowUp':
      event.preventDefault()
      if (!open.value) reveal()
      else move(-1)
      break
    case 'Enter': {
      const city = cities.value[activeIndex.value]
      if (open.value && city) {
        event.preventDefault()
        select(city)
      }
      break
    }
    case 'Escape':
      if (open.value) {
        event.preventDefault()
        close()
      }
      break
  }
}

function onDocumentPointerDown(event: MouseEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) {
    close()
  }
}

watch(
  () => props.countryCode,
  () => {
    // A different country invalidates the suggestions and any highlighted row;
    // the typed value itself is preserved so the caller decides whether to
    // clear it.
    cities.value = []
    activeIndex.value = -1
    if (open.value) {
      void load(search.value)
    }
  },
)

watch(cities, (rows) => {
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
  document.removeEventListener('mousedown', onDocumentPointerDown)
  clearDebounce()
})
</script>

<template>
  <div ref="root" class="relative space-y-1.5">
    <label v-if="label" :for="id" class="block text-sm font-medium text-ink">
      {{ label }}
    </label>

    <div class="relative">
      <MapPin
        class="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        aria-hidden="true"
      />
      <input
        :id="id"
        ref="input"
        :value="modelValue ?? ''"
        :name="name"
        :disabled="disabled"
        :placeholder="placeholder ?? t('profile.cityPlaceholder')"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :aria-expanded="open"
        :aria-controls="listboxId"
        :aria-activedescendant="activeDescendant"
        role="combobox"
        aria-autocomplete="list"
        autocomplete="address-level2"
        class="block w-full rounded-lg border bg-surface py-2 pe-9 ps-9 text-sm text-ink outline-none transition placeholder:text-subtle disabled:cursor-not-allowed disabled:bg-inset disabled:text-subtle"
        :class="
          error
            ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/25'
            : 'border-line focus:border-brand focus:ring-2 focus:ring-brand-ring'
        "
        @input="onInput"
        @focus="reveal"
        @keydown="onKeydown"
      />
      <button
        v-if="modelValue"
        type="button"
        class="absolute inset-y-0 end-0 grid w-9 place-items-center text-muted hover:text-ink"
        :aria-label="t('common.clear')"
        @click="emit('update:modelValue', '')"
      >
        <X class="size-4" aria-hidden="true" />
      </button>
    </div>

    <div
      v-if="open"
      class="absolute inset-x-0 top-full z-50 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg"
    >
      <ul
        :id="listboxId"
        ref="listbox"
        role="listbox"
        :aria-label="label ?? t('profile.city')"
        class="max-h-64 overflow-y-auto p-1"
      >
        <li v-if="loading" class="flex items-center gap-2 px-3 py-4 text-sm text-muted">
          <Search class="size-4 animate-pulse" aria-hidden="true" />
          {{ t('common.loading') }}
        </li>

        <li
          v-else-if="failed"
          class="px-3 py-4 text-sm text-danger-ink"
        >
          {{ t('profile.citySearchFailed') }}
        </li>

        <li v-else-if="cities.length === 0" class="px-3 py-4 text-sm text-muted">
          {{ canSearch ? t('profile.cityNoSuggestions') : t('profile.citySelectCountryFirst') }}
        </li>

        <template v-else>
          <li
            v-for="(city, index) in cities"
            :id="optionId(index)"
            :key="`${city}-${index}`"
            role="option"
            :data-index="index"
            :aria-selected="city === modelValue"
            class="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink"
            :class="index === activeIndex ? 'bg-inset' : 'hover:bg-inset'"
            @mouseenter="activeIndex = index"
            @click="select(city)"
          >
            <span class="min-w-0 flex-1 truncate">{{ city }}</span>
            <Check
              v-if="city === modelValue"
              class="size-4 shrink-0 text-brand"
              aria-hidden="true"
            />
          </li>
        </template>
      </ul>

      <p class="border-t border-line px-3 py-2 text-caption text-subtle">
        {{ t('profile.cityManualHint') }}
      </p>
    </div>

    <p v-if="error" :id="`${id}-error`" class="text-small text-danger-ink" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-small text-muted">
      {{ hint }}
    </p>
  </div>
</template>
