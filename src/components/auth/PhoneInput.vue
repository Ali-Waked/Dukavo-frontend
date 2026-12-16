<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { Check, ChevronDown, Globe, Search } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { CountryOption } from '@/types/profile'
import BaseInput from '@/components/ui/BaseInput.vue'

/**
 * Phone field with a searchable country-code trigger.
 *
 * The national number is always rendered with dir="ltr" — phone numbers are a
 * sequence of digits, not Arabic or Latin prose. The emitted value is the same
 * simple string the registration API has always accepted: dial code + number.
 * No request payload or validation rule changes here.
 */

const props = withDefaults(
  defineProps<{
    modelValue?: string
    countries?: readonly CountryOption[]
    countryIso?: string
    label?: string
    hint?: string
    error?: string | null
    loading?: boolean
    listFailed?: boolean
    required?: boolean
    name?: string
  }>(),
  {
    modelValue: '',
    countries: () => [],
    countryIso: '',
    label: undefined,
    hint: undefined,
    error: null,
    loading: false,
    listFailed: false,
    required: false,
    name: 'phone',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  blur: [event: FocusEvent]
}>()

const { t } = useI18n()
const id = useId()
const root = ref<HTMLElement | null>(null)
const trigger = ref<HTMLButtonElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const list = ref<HTMLElement | null>(null)

const open = ref(false)
const query = ref('')
const activeIndex = ref(-1)
// No arbitrary preselection: the first entry of an alphabetical list is not
// a sensible dial code (in Arabic it is Iceland). The configured default or
// the merchant's own choice sets it.
const selectedIso = ref(props.countryIso || '')

const selected = computed(() => props.countries.find((country) => country.iso2 === selectedIso.value) ?? null)

const filtered = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return props.countries

  return props.countries.filter((country) =>
    [country.name, country.name_en, country.name_ar, country.native, country.iso2, country.dial_code]
      .join(' ')
      .toLowerCase()
      .includes(needle),
  )
})

const number = ref('')

function combined(): string {
  const prefix = selected.value?.dial_code?.trim() ?? ''
  const digits = number.value.trim()
  return prefix && digits ? `${prefix}${digits}` : digits
}

function syncFromModel(): void {
  const value = props.modelValue.trim()
  if (!value) {
    number.value = ''
    return
  }
  if (combined() === value) return

  const dial = selected.value?.dial_code?.trim()
  number.value = dial && value.startsWith(dial) ? value.slice(dial.length).trim() : value
}

syncFromModel()
watch(() => props.modelValue, syncFromModel)
watch(
  () => props.countryIso,
  (iso) => {
    if (iso && props.countries.some((country) => country.iso2 === iso)) selectedIso.value = iso
  },
)
// The list often arrives after the configured default; apply it then.
watch(
  () => props.countries,
  (list) => {
    if (!selectedIso.value && props.countryIso && list.some((country) => country.iso2 === props.countryIso)) {
      selectedIso.value = props.countryIso
    }
  },
)
watch(selectedIso, () => {
  if (!open.value) emit('update:modelValue', combined())
})

function openList(): void {
  if (props.loading || props.listFailed || open.value) return
  query.value = ''
  open.value = true
  void nextTick(() => {
    searchInput.value?.focus()
    const index = filtered.value.findIndex((country) => country.iso2 === selectedIso.value)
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

function pick(iso: string): void {
  selectedIso.value = iso
  closeList(true)
  emit('update:modelValue', combined())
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
    const country = filtered.value[activeIndex.value]
    if (country) pick(country.iso2)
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

function onNumberInput(value: string): void {
  number.value = value
  emit('update:modelValue', combined())
}

onMounted(() => document.addEventListener('mousedown', onDocumentPointerDown))
onBeforeUnmount(() => document.removeEventListener('mousedown', onDocumentPointerDown))
</script>

<template>
  <div class="space-y-1.5">
    <span :id="`${id}-label`" class="block text-sm font-medium text-ink">
      {{ label }}
      <span v-if="required" class="text-danger" aria-hidden="true">*</span>
    </span>

    <div class="flex gap-2">
      <div ref="root" class="relative shrink-0">
        <button
          ref="trigger"
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          :aria-expanded="open"
          :aria-controls="`${id}-listbox`"
          :aria-labelledby="`${id}-label`"
          :aria-busy="loading || undefined"
          :disabled="loading || listFailed"
          class="flex h-12 min-w-7.5 items-center gap-1.5 rounded-xl border bg-surface px-2.5 text-sm text-ink outline-none transition disabled:cursor-not-allowed disabled:opacity-70"
          :class="error ? 'border-danger' : 'border-line hover:border-line-strong'"
          @click="openList"
          @keydown.down.prevent="openList"
        >
          <template v-if="loading">
            <span class="shimmer size-5 rounded" aria-hidden="true" />
          </template>
          <template v-else>
            <span v-if="selected" class="text-lg leading-none" aria-hidden="true">{{ selected.flag }}</span>
            <Globe v-else class="size-4 text-muted" aria-hidden="true" />
            <span class="auth-ltr font-medium" aria-hidden="true">{{ selected?.dial_code ?? '—' }}</span>
          </template>
          <ChevronDown class="size-3.5 text-muted transition" :class="open ? 'rotate-180' : ''" aria-hidden="true" />
        </button>

        <div
          v-if="open"
          class="absolute start-0 top-full z-dropdown mt-1 w-72 max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-xl"
        >
          <div class="border-b border-line p-2">
            <div class="relative">
              <Search class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden="true" />
              <input
                ref="searchInput"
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
              {{ t('auth.field.countriesEmpty') }}
            </li>
            <li
              v-for="(country, index) in filtered"
              :key="country.iso2"
              :data-index="index"
              role="option"
              :aria-selected="country.iso2 === selectedIso"
              class="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm hover:bg-surface-2"
              :class="index === activeIndex ? 'bg-surface-2' : ''"
              @mouseenter="activeIndex = index"
              @click="pick(country.iso2)"
            >
              <span class="text-lg leading-none" aria-hidden="true">{{ country.flag }}</span>
              <span class="min-w-0 flex-1 truncate">{{ country.name }}</span>
              <span class="auth-ltr text-caption text-muted">{{ country.dial_code }}</span>
              <Check v-if="country.iso2 === selectedIso" class="size-4 shrink-0 text-brand-ink" aria-hidden="true" />
            </li>
          </ul>
        </div>
      </div>

      <BaseInput
        :model-value="number"
        :label="undefined"
        :aria-label="label"
        :placeholder="t('register.phone')"
        :error="error"
        :hint="listFailed ? t('auth.field.countriesError') : hint"
        :name="name"
        type="tel"
        inputmode="tel"
        autocomplete="tel-national"
        field-dir="ltr"
        auth
        class="min-w-0 flex-1"
        @update:model-value="onNumberInput"
        @blur="emit('blur', $event)"
      />
    </div>
  </div>
</template>
