<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown, Search } from '@/components/icons'
import { useI18n } from '@/i18n'
import {
  currencyMatches,
  currencyMeta,
  currencyOptions,
  type CurrencyMeta,
} from '@/utils/currency'

/**
 * Searchable currency picker.
 *
 * A native `<select>` is perfect for a handful of options but unusable for the
 * full ISO 4217 catalogue, where a merchant may only remember "dinar" or
 * "kw". This is a listbox pattern: type to filter by code, English/Arabic name
 * or symbol, move with the arrow keys, accept with Enter and dismiss with
 * Escape. Logical spacing keeps it correct in RTL without a second layout.
 *
 * The server's catalogue remains the authority; `codes` lets a caller restrict
 * this list to exactly what the API returned.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    label?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    name?: string
    placeholder?: string
    /** Restrict the list to these ISO codes, e.g. the server's options. */
    codes?: readonly string[]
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
    codes: undefined,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t, locale } = useI18n()
const id = useId()
const listboxId = `${id}-listbox`
const optionId = (index: number): string => `${id}-option-${index}`

const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const listbox = ref<HTMLElement | null>(null)

const all = computed(() => currencyOptions(locale.value, props.codes))
const selected = computed(() => currencyMeta(props.modelValue, locale.value))

const filtered = computed(() => {
  const matches = all.value.filter((currency) => currencyMatches(currency, query.value))

  // Keep the selected currency reachable at the top when nothing is typed;
  // otherwise the list stays alphabetical, which is what a search user expects.
  if (!query.value.trim()) {
    const index = matches.findIndex((currency) => currency.code === selected.value.code)
    if (index > 0) {
      const [chosen] = matches.splice(index, 1)
      if (chosen) {
        matches.unshift(chosen)
      }
    }
  }

  return matches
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
    const index = filtered.value.findIndex((currency) => currency.code === selected.value.code)
    activeIndex.value = index >= 0 ? index : filtered.value.length > 0 ? 0 : -1
    scrollActiveIntoView()
  })
}

function openList(): void {
  if (props.disabled || open.value) {
    return
  }

  query.value = ''
  open.value = true
}

function closeList(returnFocus = false): void {
  if (!open.value) {
    return
  }

  open.value = false
  query.value = ''
  activeIndex.value = -1

  if (returnFocus) {
    void nextTick(() => trigger.value?.focus())
  }
}

function toggle(): void {
  if (open.value) {
    closeList()
  } else {
    openList()
  }
}

function select(currency: CurrencyMeta): void {
  emit('update:modelValue', currency.code)
  closeList(true)
}

function scrollActiveIntoView(): void {
  void nextTick(() => {
    const active = listbox.value?.querySelector<HTMLElement>(
      `[data-index="${activeIndex.value}"]`,
    )
    active?.scrollIntoView({ block: 'nearest' })
  })
}

function move(step: number): void {
  if (filtered.value.length === 0) {
    activeIndex.value = -1
    return
  }

  const next = activeIndex.value < 0
    ? (step > 0 ? 0 : filtered.value.length - 1)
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
      const currency = filtered.value[activeIndex.value]
      if (currency) {
        select(currency)
      }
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
  if (!open.value) {
    return
  }

  if (!root.value?.contains(event.target as Node)) {
    closeList()
  }
}

watch(open, (isOpen) => {
  if (isOpen) {
    focusSearch()
  }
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
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocumentPointerDown))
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
      :aria-label="label ? undefined : t('currency.selectPlaceholder')"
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
      <span
        class="grid size-8 shrink-0 place-items-center rounded-md bg-inset text-xs font-semibold tabular-nums text-muted"
        aria-hidden="true"
      >
        {{ selected.symbol }}
      </span>

      <span class="min-w-0 flex-1">
        <span class="flex items-center gap-2">
          <span class="font-medium text-ink">{{ selected.code }}</span>
          <span class="truncate text-muted">{{ selected.name }}</span>
        </span>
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
            :aria-label="t('currency.searchPlaceholder')"
            :placeholder="t('currency.searchPlaceholder')"
            class="block w-full rounded-md border border-line bg-surface py-1.5 pe-3 ps-8 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring"
            @keydown="onSearchKeydown"
          />
        </div>
      </div>

      <ul
        :id="listboxId"
        ref="listbox"
        role="listbox"
        :aria-label="label ?? t('currency.selectPlaceholder')"
        class="max-h-64 overflow-y-auto p-1"
      >
        <li v-if="filtered.length === 0" class="px-3 py-6 text-center text-sm text-muted">
          {{ t('common.noResults') }}
        </li>

        <li
          v-for="(currency, index) in filtered"
          :id="optionId(index)"
          :key="currency.code"
          role="option"
          :data-index="index"
          :aria-selected="currency.code === selected.code"
          class="flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm"
          :class="
            index === activeIndex
              ? 'bg-inset text-ink'
              : 'text-ink hover:bg-inset'
          "
          @mouseenter="activeIndex = index"
          @click="select(currency)"
        >
          <span
            class="grid size-8 shrink-0 place-items-center rounded-md bg-surface text-xs font-semibold tabular-nums text-muted ring-1 ring-line"
            aria-hidden="true"
          >
            {{ currency.symbol }}
          </span>

          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{{ currency.name }}</span>
            <span class="block text-caption text-subtle">
              {{ currency.code }}
              <template v-if="currency.decimals !== 2">
                · {{ t('currency.decimals', { count: currency.decimals }) }}
              </template>
            </span>
          </span>

          <Check
            v-if="currency.code === selected.code"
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
