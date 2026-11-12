import type { LucideIcon } from '@/components/icons'
import {
  Box,
  CreditCard,
  HelpCircle,
  Languages,
  Layers,
  MessageCircle,
  Rocket,
  ShieldCheck,
  ShoppingCart,
  Store,
  Workflow,
} from '@/components/icons'

/**
 * Resolve a Help Center category's icon name to a component.
 *
 * Categories store a free-text icon name the platform team picks; the
 * catalogue here is the set the seeded content uses. An unknown name is not an
 * error — it renders the question-mark fallback, because a category must
 * never disappear from the reader over a typo in its icon field.
 */

const ICONS: Record<string, LucideIcon> = {
  rocket: Rocket,
  box: Box,
  layers: Layers,
  cart: ShoppingCart,
  store: Store,
  'credit-card': CreditCard,
  workflow: Workflow,
  'message-circle': MessageCircle,
  languages: Languages,
  shield: ShieldCheck,
}

export function helpCategoryIcon(name: string | null | undefined): LucideIcon {
  const key = name?.trim().toLocaleLowerCase()

  // `hasOwn` proves the key exists; the local keeps the narrowed value.
  const icon = key !== undefined && Object.hasOwn(ICONS, key) ? ICONS[key] : undefined

  return icon ?? HelpCircle
}

/** The names a category form may offer as icons, in catalogue order. */
export const HELP_CATEGORY_ICON_NAMES: string[] = Object.keys(ICONS)
