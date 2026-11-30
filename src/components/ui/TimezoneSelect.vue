<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown, Search } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { TimezoneOption } from '@/types/profile'

/**
 * Searchable IANA timezone picker.
 *
 * There are nearly 600 zones; a native select makes finding "Asia/Dubai"
 * painful. Filtering is client-side because the catalogue is loaded once and is
 * small enough to keep in memory.
 */
const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    timezones: readonly TimezoneOption[]
    label?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    name?: string
    placeholder?: string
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
  },
)

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const { t } = useI18n()
const id = useId()
const listboxId = `${id}-listbox`
const optionId = (index: number): string => `${id}-option-${index}`

const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
const selected = computed(
  () => props.timezones.find((zone) => zone.value === props.modelValue) ?? null,
)

function labelFor(zone: TimezoneOption): string {
  return zone.label || zone.value.replace(/_/g, ' ')
}

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (needle === '') return props.timezones

  return props.timezones.filter(
    (zone) =>
      zone.value.toLowerCase().includes(needle) ||
      zone.label.toLowerCase().includes(needle) ||
      (zone.offset ?? '').toLowerCase().includes(needle),
  )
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

function select(zone: TimezoneOption): void {
  emit('update:modelValue', zone.value)
  close(true)
}

function close(returnFocus = false): void {
  if (!open.value) return
  open.value = false
  query.value = ''
  activeIndex.value = -1
  if (returnFocus) {
    void nextTick(() => root.value?.querySelector('button')?.focus())
  }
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
      break
    case 'End':
      event.preventDefault()
      activeIndex.value = filtered.value.length - 1
      break
    case 'Enter': {
      event.preventDefault()
      const zone = filtered.value[activeIndex.value]
      if (zone) select(zone)
      break
    }
    case 'Escape':
      event.preventDefault()
      close(true)
      break
    case 'Tab':
      close()
      break
  }
}

const root = ref<HTMLElement | null>(null)

function onDocumentPointerDown(event: MouseEvent): void {
  if (open.value && !root.value?.contains(event.target as Node)) close()
}

watch(open, (isOpen) => {
  if (isOpen) {
    void nextTick(() => {
      const input = root.value?.querySelector<HTMLInputElement>('input')
      input?.focus()
      activeIndex.value = filtered.value.findIndex((zone) => zone.value === selected.value?.value)
    })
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
      type="button"
      role="combobox"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-describedby="describedBy"
      :aria-invalid="error ? 'true' : undefined"
      :disabled="disabled"
      :name="name"
      class="flex w-full items-center gap-2 rounded-lg border bg-surface px-3 py-2 text-start text-sm text-ink outline-none transition disabled:cursor-not-allowed disabled:bg-inset disabled:text-subtle"
      :class="
        error
          ? 'border-danger focus:border-danger focus:ring-2 focus:ring-danger/25'
          : 'border-line focus:border-brand focus:ring-2 focus:ring-brand-ring'
      "
      @click="open ? close() : (open = true)"
      @keydown.down.prevent="open = true"
    >
      <span class="min-w-0 flex-1 truncate" :class="selected ? 'font-medium' : 'text-muted'">
        {{ selected ? labelFor(selected) : (placeholder ?? t('profile.timezonePlaceholder')) }}
      </span>
      <span v-if="selected?.offset" class="shrink-0 text-caption text-muted">
        {{ selected.offset }}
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
            v-model="query"
            type="search"
            role="combobox"
            autocomplete="off"
            spellcheck="false"
            :aria-expanded="open"
            :aria-controls="listboxId"
            :aria-activedescendant="activeDescendant"
            :aria-label="t('profile.timezoneSearch')"
            :placeholder="t('profile.timezoneSearch')"
            class="block w-full rounded-md border border-line bg-surface py-1.5 pe-3 ps-8 text-sm text-ink outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-brand-ring"
            @keydown="onSearchKeydown"
          />
        </div>
      </div>

      <ul
        :id="listboxId"
        role="listbox"
        :aria-label="label ?? t('profile.timezone')"
        class="max-h-64 overflow-y-auto p-1"
      >
        <li v-if="filtered.length === 0" class="px-3 py-6 text-center text-sm text-muted">
          {{ t('common.noResults') }}
        </li>

        <li
          v-for="(zone, index) in filtered"
          :id="optionId(index)"
          :key="zone.value"
          role="option"
          :aria-selected="zone.value === selected?.value"
          class="flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-sm text-ink"
          :class="index === activeIndex ? 'bg-inset' : 'hover:bg-inset'"
          @mouseenter="activeIndex = index"
          @click="select(zone)"
        >
          <span class="min-w-0 flex-1">
            <span class="block truncate">{{ labelFor(zone) }}</span>
            <span v-if="zone.region !== zone.value" class="block text-caption text-subtle">
              {{ zone.value }}
            </span>
          </span>
          <span v-if="zone.offset" class="shrink-0 text-caption text-muted">
            {{ zone.offset }}
          </span>
          <Check
            v-if="zone.value === selected?.value"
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
