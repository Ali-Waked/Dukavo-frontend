import { hasMessage, useI18n } from '@/i18n'
import type { MarketingFeature } from '@/types/marketing'

/**
 * Copy resolution for a public capability.
 *
 * The backend owns the fallback name and description; the local catalogue
 * carries the hand-written, more specific copy when a translation exists.
 * Resolving both through one helper keeps every surface (hero, section, list)
 * reading the same words.
 */
export function useFeatureCopy() {
  const { t } = useI18n()

  function localized(key: string, fallback: string): string {
    return hasMessage(key) ? t(key) : fallback
  }

  function featureName(feature: MarketingFeature): string {
    return localized(`marketing.features.item.${feature.slug}.name`, feature.name)
  }

  function featureDescription(feature: MarketingFeature): string {
    return localized(`marketing.features.item.${feature.slug}.description`, feature.description)
  }

  return { featureName, featureDescription, localized }
}
