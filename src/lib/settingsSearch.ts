import type {
  PlatformSetting,
  SettingsCategorySummary,
} from '@/types/settings'

/**
 * Search across the platform configuration catalogue.
 *
 * The index is built from the same server catalogue the forms render, so a
 * result can never point at a setting the API does not define. Both language
 * variants are indexed regardless of the active locale: an operator reading
 * the Arabic interface can still find a setting by its English name (and the
 * reverse), which is how mixed-language teams actually work.
 *
 * This module deliberately has no Vue, router or HTTP imports so the ranking
 * rules can be unit-tested with the plain Node runner.
 */

export type SettingsLocale = 'en' | 'ar'

export interface SettingsSearchEntry {
  key: string
  field: string
  category: string
  categoryLabel: string
  categoryLabelAlt: string
  label: string
  labelAlt: string
  description: string
  descriptionAlt: string
  group: string | null
  /** Web destination for the section that owns the setting. */
  route: string
  /** Fragment that focuses the field after navigation. */
  hash: string
  isSecret: boolean
  source: PlatformSetting['source']
}

export interface SettingsSearchResult extends SettingsSearchEntry {
  score: number
  /** Localized label resolved for the active locale. */
  displayLabel: string
  displayDescription: string
  displayCategory: string
}

/** Sections whose page is not the generic field renderer. */
const SPECIAL_SECTION_ROUTES: Record<string, string> = {
  features: '/platform/settings/features',
  infrastructure: '/platform/settings/infrastructure',
}

export function settingsSectionRoute(category: string): string {
  return SPECIAL_SECTION_ROUTES[category] ?? `/platform/settings/${category}`
}

/**
 * Definitions are allowed to omit a group (infrastructure settings do), and the
 * API serializes it as null. Treat any non-string as an empty needle instead of
 * throwing while the index is rebuilt during a component update.
 */
function decode(value: string | null | undefined): string {
  if (typeof value !== 'string') return ''

  return value
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function tokens(query: string): string[] {
  return decode(query).split(' ').filter(Boolean)
}

export function buildSettingsSearchIndex(
  categories: SettingsCategorySummary[],
): SettingsSearchEntry[] {
  return categories.flatMap((category) =>
    category.settings.map((setting) => ({
      key: setting.key,
      field: setting.field,
      category: category.category,
      categoryLabel: category.label,
      categoryLabelAlt: category.label_ar || category.label,
      label: setting.label,
      labelAlt: setting.label_ar || setting.label,
      description: setting.description,
      descriptionAlt: setting.description_ar || setting.description,
      group: setting.group,
      route: settingsSectionRoute(category.category),
      // Specialist pages do not render the generic field list, so a fragment
      // would point at nothing.
      hash: SPECIAL_SECTION_ROUTES[category.category] ? '' : `#setting-${setting.field}`,
      isSecret: setting.is_secret,
      source: setting.source,
    })),
  )
}

function scoreEntry(entry: SettingsSearchEntry, needles: string[], query: string): number {
  const label = decode(entry.label)
  const labelAlt = decode(entry.labelAlt)
  const description = decode(entry.description)
  const descriptionAlt = decode(entry.descriptionAlt)
  const key = decode(entry.key)
  const group = decode(entry.group)
  const category = decode(entry.categoryLabel)
  const categoryAlt = decode(entry.categoryLabelAlt)
  const haystack = [label, labelAlt, description, descriptionAlt, key, group, category, categoryAlt].join(' ')

  // Every query token must appear somewhere; otherwise a two-word query would
  // match rows that only contain one word.
  if (!needles.every((needle) => haystack.includes(needle))) {
    return 0
  }

  const phrase = decode(query)
  let score = 10

  if (label === phrase || labelAlt === phrase) score = 100
  else if (key === phrase) score = 95
  else if (label.startsWith(phrase) || labelAlt.startsWith(phrase)) score = 85
  else if (key.startsWith(phrase)) score = 80
  else if (label.includes(phrase) || labelAlt.includes(phrase)) score = 70
  else if (key.includes(phrase)) score = 60
  else if (group.includes(phrase)) score = 40
  else if (description.includes(phrase) || descriptionAlt.includes(phrase)) score = 30
  else if (category.includes(phrase) || categoryAlt.includes(phrase)) score = 20

  // Prefer the field name and localised label when several rows tie.
  if (needles.every((needle) => label.includes(needle) || labelAlt.includes(needle))) {
    score += 5
  }

  return score
}

export function searchSettings(
  index: SettingsSearchEntry[],
  query: string,
  locale: SettingsLocale,
  limit = 20,
): SettingsSearchResult[] {
  const trimmed = query.trim()

  if (trimmed.length === 0) {
    return []
  }

  const needles = tokens(trimmed)

  if (needles.length === 0) {
    return []
  }

  return index
    .map((entry) => ({ entry, score: scoreEntry(entry, needles, trimmed) }))
    .filter((result) => result.score > 0)
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score
      return left.entry.label.localeCompare(right.entry.label)
    })
    .slice(0, Math.max(1, limit))
    .map(({ entry, score }) => ({
      ...entry,
      score,
      displayLabel: locale === 'ar' ? entry.labelAlt : entry.label,
      displayDescription: locale === 'ar' ? entry.descriptionAlt : entry.description,
      displayCategory: locale === 'ar' ? entry.categoryLabelAlt : entry.categoryLabel,
    }))
}
