<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown, Search } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * Searchable select for the short option lists used in the auth wizard.
 *
 * A native select is still the right answer for tiny lists; this component is
 * for lists long enough to benefit from typing (countries, languages) and keeps
 * the ARIA combobox pattern, arrow-key navigation and empty state in one place.
 */

const props = withDefaults(
  defineProps<{
    modelValue?: string
    options?: Array<{ value: string; label: string }>
    label?: string
    hint?: string
    error?: string | null
    placeholder?: string
    name?: string
    required?: boolean
    disabled?: boolean
    loading?: boolean
    emptyMessage?: string
  }>(),
  {
    modelValue: '',
    options: () => [],
    label: undefined,
    hint: undefined,
    error: null,
    placeholder: undefined,
    name: undefined,
    required: false,
    disabled: false,
    loading: false,
    emptyMessage: undefined,
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const search = ref<HTMLInputElement | null>(null)
const list = ref<HTMLElement | null>(null)

const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)

const selected = computed(() => props.options.find((option) => option.value === props.modelValue) ?? null)
const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return needle
    ? props.options.filter((option) => option.label.toLowerCase().includes(needle))
    : props.options
})

function openList(): void {
  if (props.disabled || props.loading || open.value) return
  query.value = ''
  open.value = true
  void nextTick(() => {
    search.value?.focus()
    const index = filtered.value.findIndex((option) => option.value === props.modelValue)
    activeIndex.value = index >= 0 ? index : filtered.value.length ? 0 : -1
  })
}

function closeList(returnFocus = false): void {
  if (!open.value) return
  open.value = false
  query.value = ''
  activeIndex.value = -1
  if (returnFocus) void nextTick(() => trigger.value?.focus())
}

function pick(value: string): void {
  emit('update:modelValue', value)
  closeList(true)
}

function move(step: number): void {
  if (!filtered.value.length) return
  activeIndex.value =
    activeIndex.value < 0
      ? step > 0
        ? 0
        : filtered.value.length - 1
      : (activeIndex.value + step + filtered.value.length) % filtered.value.length
  void nextTick(() => {
    list.value
      ?.querySelector<HTMLElement>(`[data-index="${activeIndex.value}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  })
}

function onSearchKeydown(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    move(event.key === 'ArrowDown' ? 1 : -1)
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const option = filtered.value[activeIndex.value]
    if (option) pick(option.value)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    closeList(true)
  } else if (event.key === 'Tab') {
    closeList()
  }
}

function onDocumentPointerDown(event: MouseEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) closeList()
}

onMounted(() => document.addEventListener('mousedown', onDocumentPointerDown))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocumentPointerDown))

watch(filtered, (rows) => {
  if (!rows.length) activeIndex.value = -1
  else if (activeIndex.value >= rows.length) activeIndex.value = rows.length - 1
})
</script>

<template>
  <div ref="root" class="relative space-y-1.5">
    <span :id="`${id}-label`" class="block text-sm font-medium text-ink">
      {{ label }}
      <span v-if="required" class="text-danger" aria-hidden="true">*</span>
    </span>

    <button
      ref="trigger"
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="`${id}-listbox`"
      :aria-labelledby="label ? `${id}-label` : undefined"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="error ? `${id}-error` : hint ? `${id}-hint` : undefined"
      :disabled="disabled || loading"
      :name="name"
      class="flex h-12 w-full items-center gap-2 rounded-xl border bg-surface px-3.5 text-start text-base text-ink outline-none transition disabled:cursor-not-allowed disabled:opacity-70"
      :class="error ? 'border-danger' : 'border-line hover:border-line-strong focus:border-brand focus:ring-2 focus:ring-brand-ring'"
      @click="openList"
      @keydown.down.prevent="openList"
    >
      <template v-if="loading">
        <span class="shimmer h-4 flex-1 rounded" aria-hidden="true" />
      </template>
      <template v-else>
        <span class="min-w-0 flex-1 truncate" :class="selected ? 'text-ink' : 'text-subtle'">
          {{ selected?.label ?? placeholder ?? '' }}
        </span>
      </template>
      <ChevronDown class="size-4 shrink-0 text-muted transition" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
    </button>

    <div
      v-if="open"
      class="absolute inset-x-0 z-dropdown mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
    >
      <div class="border-b border-line p-2">
        <div class="relative">
          <Search class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            ref="search"
            v-model="query"
            type="search"
            role="combobox"
            autocomplete="off"
            :aria-label="t('action.search')"
            :aria-controls="`${id}-listbox`"
            :placeholder="t('action.search')"
            class="h-10 w-full rounded-lg border border-line bg-surface pe-3 ps-9 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring"
            @keydown="onSearchKeydown"
          />
        </div>
      </div>
      <ul :id="`${id}-listbox`" ref="list" role="listbox" class="max-h-64 overflow-y-auto p-1">
        <li v-if="!filtered.length" class="px-3 py-6 text-center text-sm text-muted">
          {{ emptyMessage ?? t('common.noResults') }}
        </li>
        <li
          v-for="(option, index) in filtered"
          :key="option.value"
          :data-index="index"
          role="option"
          :aria-selected="option.value === modelValue"
          class="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-surface-2"
          :class="index === activeIndex ? 'bg-surface-2' : ''"
          @mouseenter="activeIndex = index"
          @click="pick(option.value)"
        >
          <span class="min-w-0 flex-1 truncate">{{ option.label }}</span>
          <Check v-if="option.value === modelValue" class="size-4 shrink-0 text-brand-ink" aria-hidden="true" />
        </li>
      </ul>
    </div>

    <p v-if="error" :id="`${id}-error`" class="flex items-start gap-1.5 text-small text-danger-ink" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-small text-muted">{{ hint }}</p>
  </div>
</template>
