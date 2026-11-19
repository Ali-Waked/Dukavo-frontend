import { toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { useI18n } from '@/i18n'
import type { PublicStorefront } from '@/types/storefront'
import { useSeo, type SeoAlternate } from './useSeo'

interface StorefrontSeoOptions {
  /** The resolved store identity; may still be null while the request is in flight. */
  shop: MaybeRefOrGetter<PublicStorefront | null>
  /** Canonical store path from the layout store. */
  basePath: Ref<string>
  /** Fallback built from the route params while the store is loading. */
  fallbackPath: Ref<string>
  /** Extra path under the store root, e.g. `/products`. */
  path: string
  /** Transactional pages are excluded from indexes. */
  noindex?: boolean
}

/**
 * Per-store metadata for the public storefront.
 *
 * The store is the source of truth for its own name and description, and its
 * configured locales become the hreflang set. URLs use `?locale=` for languages
 * other than the store default, which the i18n module honours before storage.
 */
export function useStorefrontSeo(options: StorefrontSeoOptions): void {
  const { t, locale } = useI18n()
  const { set: setSeo } = useSeo()

  function urlFor(forLocale: string): string {
    const storePath = options.basePath.value || options.fallbackPath.value
    const defaultLocale = toValue(options.shop)?.default_locale ?? 'en'
    const query = forLocale === defaultLocale ? '' : `?locale=${forLocale}`
    return `${window.location.origin}${storePath}${options.path}${query}`
  }

  watch(
    [() => toValue(options.shop), locale],
    ([shop]) => {
      const alternateLocales = shop?.enabled_locales?.length ? shop.enabled_locales : ['en', 'ar']
      const alternates: SeoAlternate[] = alternateLocales.map((code) => ({
        hreflang: code,
        href: urlFor(code),
      }))

      setSeo({
        title: shop?.name ?? t('pageTitle.shop'),
        description: shop?.description ?? t('shop.catalogue.subtitle'),
        canonical: urlFor(locale.value),
        alternates,
        noindex: options.noindex ?? false,
      })
    },
    { immediate: true },
  )
}
