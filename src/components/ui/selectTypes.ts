import type { LucideIcon } from '@/components/icons'

/** One choice in a non-searchable {@link BaseSelect}. */
export interface SelectOption {
  value: string | number
  label: string
  /** Secondary line shown under the label. */
  description?: string
  /** Lucide icon rendered before the label. */
  icon?: LucideIcon
  disabled?: boolean
}

/** An optional `<optgroup>`-style heading inside the dropdown panel. */
export interface SelectOptionGroup {
  label: string
  options: SelectOption[]
}
