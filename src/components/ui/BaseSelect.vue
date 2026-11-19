<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from 'vue'
import { Check, ChevronDown, LoaderCircle, X } from '@/components/icons'
import { useI18n } from '@/i18n'
import type { SelectOption, SelectOptionGroup } from './selectTypes'

/**
 * The single non-searchable select control used across Dukavo.
 *
 * It keeps the original `v-model` contract of the native `<select>` it
 * replaced — values are emitted as strings, `''` keeps meaning "empty" — but
 * renders an ARIA combobox with a teleported listbox. Teleporting means a
 * select inside a table, modal or scrolling panel is never clipped. Searchable
 * comboboxes (Country/Currency/Timezone/City) are deliberately separate and
 * are not touched by this component.
 */
defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    modelValue?: string | number | null
    label?: string
    hint?: string
    error?: string | null
    required?: boolean
    disabled?: boolean
    name?: string
    placeholder?: string
    options?: SelectOption[]
    /** Optional grouped options; takes precedence over `options`. */
    groups?: SelectOptionGroup[]
    loading?: boolean
    clearable?: boolean
    /** Value emitted by the clear button. Defaults to the native empty string. */
    clearValue?: string
    emptyMessage?: string
  }>(),
  {
    modelValue: '',
    label: undefined,
    hint: undefined,
    error: null,
    required: false,
    disabled: false,
    name: undefined,
    placeholder: undefined,
    options: () => [],
    groups: () => [],
    loading: false,
    clearable: false,
    clearValue: '',
    emptyMessage: undefined,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  change: [value: string]
}>()

const { t, dir } = useI18n()
const attrs = useAttrs()
const id = useId()
const listboxId = `${id}-listbox`

const rootClass = computed(() => attrs.class)
const rootStyle = computed(() => attrs.style)
const triggerAriaLabel = computed(() => attrs['aria-label'] as string | undefined)

const triggerAttrs = computed(() => {
  const {
    class: _class,
    style: _style,
    'aria-label': _ariaLabel,
    'aria-describedby': _callerDescribedBy,
    'aria-invalid': _callerInvalid,
    'aria-required': _callerRequired,
    id: _callerId,
    ...rest
  } = attrs
  return rest
})

const describedBy = computed(() => {
  const own = props.error ? `${id}-error` : props.hint ? `${id}-hint` : undefined
  const caller = attrs['aria-describedby'] as string | undefined
  return [caller, own].filter(Boolean).join(' ') || undefined
})

/** All choices in visual order, used for keyboard traversal and selection. */
const flattened = computed<SelectOption[]>(() =>
  props.groups?.length ? props.groups.flatMap((group) => group.options) : props.options,
)

/** Rendering rows keep their global index so keyboard and DOM ids stay in sync. */
const renderGroups = computed(() => {
  let index = 0
  if (props.groups?.length) {
    return props.groups.map((group) => ({
      label: group.label as string | undefined,
      options: group.options.map((option) => ({ option, index: index++ })),
    }))
  }
  return [
    {
      label: undefined as string | undefined,
      options: props.options.map((option) => ({ option, index: index++ })),
    },
  ]
})

const selectedValueString = computed(() => String(props.modelValue ?? ''))
const isSelected = (option: SelectOption): boolean => String(option.value) === selectedValueString.value

const selectedOption = computed(() => flattened.value.find(isSelected) ?? null)
const hasValue = computed(() => props.modelValue !== null && props.modelValue !== '')
const displayLabel = computed(
  () => selectedOption.value?.label ?? props.placeholder ?? t('common.selectOption'),
)

const open = ref(false)
const positioned = ref(false)
const activeIndex = ref(0)
const triggerEl = ref<HTMLButtonElement | null>(null)
const menuEl = ref<HTMLElement | null>(null)
const rootEl = ref<HTMLElement | null>(null)

const menuStyle = ref<Record<string, string>>({
  top: '0px',
  left: '0px',
  width: '12rem',
  maxHeight: 'var(--select-panel-max-height)',
  '--pop-origin': 'top center',
})

const activeOptionId = computed(() =>
  open.value && flattened.value[activeIndex.value] ? `${id}-option-${activeIndex.value}` : undefined,
)

function firstEnabledIndex(from: number, step: number): number {
  const length = flattened.value.length
  if (!length) return -1
  for (let offset = 0; offset < length; offset += 1) {
    const index = (((from + offset * step) % length) + length) % length
    if (!flattened.value[index]?.disabled) return index
  }
  return -1
}

function scrollActiveIntoView(): void {
  menuEl.value
    ?.querySelector<HTMLElement>(`[data-option-index="${activeIndex.value}"]`)
    ?.scrollIntoView({ block: 'nearest' })
}

function positionMenu(): void {
  const trigger = triggerEl.value
  const menu = menuEl.value
  if (!trigger || !menu) return

  const rect = trigger.getBoundingClientRect()
  const width = Math.min(Math.max(rect.width, 192), window.innerWidth - 16)
  const menuHeight = menu.offsetHeight
  const spaceBelow = window.innerHeight - rect.bottom
  const spaceAbove = rect.top
  const placeBelow = spaceBelow >= menuHeight || spaceBelow >= spaceAbove

  let top = placeBelow ? rect.bottom + 6 : rect.top - menuHeight - 6
  top = Math.max(8, Math.min(top, window.innerHeight - menuHeight - 8))

  // Align to the inline end in RTL so the panel grows over the content, not
  // off the edge of the viewport.
  let left = dir.value === 'rtl' ? rect.right - width : rect.left
  left = Math.max(8, Math.min(left, window.innerWidth - width - 8))

  menuStyle.value = {
    top: `${Math.round(top)}px`,
    left: `${Math.round(left)}px`,
    width: `${Math.round(width)}px`,
    maxHeight: 'var(--select-panel-max-height)',
    '--pop-origin': placeBelow ? 'top center' : 'bottom center',
  }
}

function show(): void {
  if (props.disabled || props.loading || open.value) return
  open.value = true
  positioned.value = false
  const selectedIndex = flattened.value.findIndex(isSelected)
  activeIndex.value =
    selectedIndex >= 0 && !flattened.value[selectedIndex]?.disabled
      ? selectedIndex
      : firstEnabledIndex(0, 1)
  void nextTick(() => {
    positionMenu()
    positioned.value = true
    scrollActiveIntoView()
  })
}

function close(focusTrigger = false): void {
  if (!open.value) return
  open.value = false
  positioned.value = false
  if (focusTrigger && !props.disabled) triggerEl.value?.focus()
}

function toggle(): void {
  open.value ? close(true) : show()
}

function setActive(index: number): void {
  if (flattened.value[index]?.disabled) return
  activeIndex.value = index
}

function onPointerMove(event: PointerEvent): void {
  const row = (event.target as HTMLElement).closest<HTMLElement>('[data-option-index]')
  if (row) setActive(Number(row.dataset.optionIndex))
}

function move(step: number): void {
  const next = firstEnabledIndex(activeIndex.value + step, step)
  if (next < 0) return
  activeIndex.value = next
  scrollActiveIntoView()
}

function moveToEnd(edge: 'first' | 'last'): void {
  const next = edge === 'first' ? firstEnabledIndex(0, 1) : firstEnabledIndex(flattened.value.length - 1, -1)
  if (next < 0) return
  activeIndex.value = next
  scrollActiveIntoView()
}

function select(index: number): void {
  const option = flattened.value[index]
  if (!option || option.disabled || props.disabled || props.loading) return
  const value = String(option.value)
  if (value !== selectedValueString.value) {
    emit('update:modelValue', value)
    emit('change', value)
  }
  close(true)
}

function clear(): void {
  if (props.disabled || props.loading) return
  const value = String(props.clearValue ?? '')
  if (value !== selectedValueString.value) {
    emit('update:modelValue', value)
    emit('change', value)
  }
  close(true)
}

function onTriggerKeydown(event: KeyboardEvent): void {
  if (props.disabled || props.loading) return
  switch (event.key) {
    case 'ArrowDown':
    case 'ArrowUp':
      event.preventDefault()
      if (!open.value) {
        show()
        if (event.key === 'ArrowUp') moveToEnd('last')
      } else {
        move(event.key === 'ArrowDown' ? 1 : -1)
      }
      break
    case 'Home':
      if (open.value) {
        event.preventDefault()
        moveToEnd('first')
      }
      break
    case 'End':
      if (open.value) {
        event.preventDefault()
        moveToEnd('last')
      }
      break
    case 'Enter':
    case ' ':
      event.preventDefault()
      open.value ? select(activeIndex.value) : show()
      break
    case 'Escape':
      if (open.value) {
        event.preventDefault()
        close(true)
      }
      break
    case 'Tab':
      close(false)
      break
  }
}

function onGlobalPointerDown(event: PointerEvent): void {
  if (!open.value) return
  const target = event.target as Node
  if (rootEl.value?.contains(target) || menuEl.value?.contains(target)) return
  close(false)
}

function onGlobalKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && open.value) {
    event.preventDefault()
    close(true)
  }
}

function onScrollOrResize(event?: Event): void {
  if (!open.value) return
  if (event && menuEl.value?.contains(event.target as Node)) return
  positionMenu()
}

watch(
  () => [props.disabled, props.loading],
  ([disabled, loading]) => {
    if (disabled || loading) close(false)
  },
)

onMounted(() => {
  document.addEventListener('pointerdown', onGlobalPointerDown, true)
  document.addEventListener('keydown', onGlobalKeydown)
  document.addEventListener('scroll', onScrollOrResize, true)
  window.addEventListener('resize', onScrollOrResize)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onGlobalPointerDown, true)
  document.removeEventListener('keydown', onGlobalKeydown)
  document.removeEventListener('scroll', onScrollOrResize, true)
  window.removeEventListener('resize', onScrollOrResize)
})
</script>

<template>
  <div ref="rootEl" :class="['space-y-1.5', rootClass]" :style="rootStyle">
    <span v-if="label" :id="`${id}-label`" class="block text-sm font-medium text-ink">
      {{ label }}
      <span v-if="required" class="text-danger" aria-hidden="true">*</span>
    </span>

    <input v-if="name" type="hidden" :name="name" :value="selectedValueString" />

    <div class="relative">
      <button
        :id="id"
        ref="triggerEl"
        v-bind="triggerAttrs"
        type="button"
        role="combobox"
        class="select-trigger w-full"
        :class="clearable && hasValue && !loading ? 'pe-14' : 'pe-9'"
        :disabled="disabled || loading"
        :aria-haspopup="'listbox'"
        :aria-expanded="open"
        :aria-controls="listboxId"
        :aria-activedescendant="activeOptionId"
        :aria-labelledby="label ? `${id}-label` : undefined"
        :aria-label="triggerAriaLabel"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        :aria-required="required || undefined"
        :aria-busy="loading || undefined"
        @click="toggle"
        @keydown="onTriggerKeydown"
      >
        <component :is="selectedOption.icon" v-if="selectedOption?.icon" class="size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate" :class="selectedOption ? 'text-ink' : 'text-subtle'">
          {{ displayLabel }}
        </span>
        <LoaderCircle v-if="loading" class="size-4 shrink-0 animate-spin text-muted" aria-hidden="true" />
        <ChevronDown
          v-else
          class="pointer-events-none absolute end-3 top-1/2 size-4 shrink-0 -translate-y-1/2 text-muted transition-transform duration-150"
          :class="{ 'rotate-180': open }"
          aria-hidden="true"
        />
      </button>

      <button
        v-if="clearable && hasValue && !loading && !disabled"
        type="button"
        class="absolute end-8 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus"
        :aria-label="t('common.clearSelection')"
        @click="clear"
      >
        <X class="size-3.5" aria-hidden="true" />
      </button>
    </div>

    <p v-if="error" :id="`${id}-error`" class="text-small text-danger-ink" role="alert">
      {{ error }}
    </p>
    <p v-else-if="hint" :id="`${id}-hint`" class="text-small text-muted">
      {{ hint }}
    </p>

    <Teleport to="body">
      <Transition name="pop">
        <div
          v-if="open && !disabled && !loading"
          :id="listboxId"
          ref="menuEl"
          role="listbox"
          tabindex="-1"
          class="fixed z-[80] flex flex-col overflow-hidden rounded-[var(--select-panel-radius)] border border-line bg-surface shadow-[var(--select-shadow)]"
          :class="positioned ? 'visible' : 'invisible'"
          :style="menuStyle"
          :aria-labelledby="label ? `${id}-label` : undefined"
          :aria-label="label ? undefined : triggerAriaLabel ?? t('common.selectOption')"
          @pointermove="onPointerMove"
        >
          <div class="scrollbar-thin max-h-[var(--select-panel-max-height)] overflow-y-auto overscroll-contain p-1">
            <template v-for="(group, groupIndex) in renderGroups" :key="groupIndex">
              <div
                v-if="group.label"
                role="group"
                :aria-label="group.label"
                class="px-2.5 pb-1 pt-2 text-caption font-semibold uppercase tracking-wider text-subtle"
              >
                {{ group.label }}
              </div>
              <div
                v-for="entry in group.options"
                :id="`${id}-option-${entry.index}`"
                :key="entry.index"
                role="option"
                :aria-selected="isSelected(entry.option)"
                :aria-disabled="entry.option.disabled || undefined"
                :data-option-index="entry.index"
                :data-active="entry.index === activeIndex"
                class="select-option"
                @click="select(entry.index)"
              >
                <component :is="entry.option.icon" v-if="entry.option.icon" class="size-4 shrink-0" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate">{{ entry.option.label }}</span>
                  <span v-if="entry.option.description" class="block truncate text-caption text-muted">
                    {{ entry.option.description }}
                  </span>
                </span>
                <Check
                  v-if="isSelected(entry.option)"
                  class="size-4 shrink-0 text-brand-600"
                  aria-hidden="true"
                />
              </div>
            </template>
            <p v-if="!flattened.length" class="px-3 py-6 text-center text-small text-muted">
              {{ emptyMessage ?? t('common.noOptions') }}
            </p>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
