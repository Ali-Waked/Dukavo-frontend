import type { SearchGroup, SearchHit } from '@/types/search'

/**
 * Pure shaping helpers for the command palette.
 *
 * The component stays responsible for focus, debouncing and routing; this
 * module decides what is selectable. Keeping it free of Vue means keyboard
 * order and grouping can be tested without a DOM.
 */

export interface SearchPaletteItem {
  id: string
  group: string
  groupLabel: string
  title: string
  subtitle?: string
  description?: string
  url: string
  icon?: string
  badge?: string
  type: string
}

export interface SearchPaletteSection {
  key: string
  label: string
  items: SearchPaletteItem[]
}

function toItem(hit: SearchHit, group: string, groupLabel: string): SearchPaletteItem | null {
  const url = hit.url?.trim()

  if (!url) {
    return null
  }

  return {
    id: hit.id,
    group,
    groupLabel,
    title: hit.title,
    subtitle: hit.subtitle,
    description: hit.description,
    url,
    icon: hit.icon,
    badge: hit.badge,
    type: hit.type,
  }
}

/** Commands are results without a shelf: the empty palette labels them itself. */
export function buildCommandSection(
  commands: SearchHit[],
  label: string,
): SearchPaletteSection | null {
  const items = commands
    .map((command) => toItem(command, 'commands', label))
    .filter((item): item is SearchPaletteItem => item !== null)

  return items.length === 0 ? null : { key: 'commands', label, items }
}

/** Grouped results become sections in the order the server ranked them. */
export function buildSearchSections(groups: SearchGroup[]): SearchPaletteSection[] {
  const sections: SearchPaletteSection[] = []

  for (const group of groups) {
    const items = group.results
      .map((hit) => toItem(hit, group.key, group.label))
      .filter((item): item is SearchPaletteItem => item !== null)

    if (items.length > 0) {
      sections.push({ key: group.key, label: group.label, items })
    }
  }

  return sections
}

/**
 * Sections for the current palette state.
 *
 * An empty query shows only the permitted navigation commands; a real query
 * shows the server's ranked groups, which already put commands first when the
 * command catalogue matched.
 */
export function buildSearchSectionsFor(
  groups: SearchGroup[],
  commands: SearchHit[],
  query: string,
  commandLabel: string,
): SearchPaletteSection[] {
  if (query.trim() === '') {
    const commandsOnly = buildCommandSection(commands, commandLabel)

    return commandsOnly ? [commandsOnly] : []
  }

  return buildSearchSections(groups)
}

/** One flat list for arrow-key movement, in visual order. */
export function flattenSections(sections: SearchPaletteSection[]): SearchPaletteItem[] {
  return sections.flatMap((section) => section.items)
}

/**
 * Move the active option with wrapping.
 *
 * A palette with no options keeps the index at -1 so `Enter` cannot navigate
 * to a stale row after a query returns nothing.
 */
export function moveActiveIndex(current: number, delta: number, length: number): number {
  if (length <= 0) {
    return -1
  }

  if (current < 0) {
    return delta >= 0 ? 0 : length - 1
  }

  return (current + delta + length) % length
}

/** Clamp an index after asynchronous results replace the previous list. */
export function clampActiveIndex(current: number, length: number): number {
  if (length <= 0) {
    return -1
  }

  return Math.min(Math.max(current, 0), length - 1)
}

/** Whether a row is the active option, using ids so refreshes stay stable. */
export function isActiveItem(item: SearchPaletteItem, activeId: string | null): boolean {
  return activeId !== null && item.id === activeId
}
