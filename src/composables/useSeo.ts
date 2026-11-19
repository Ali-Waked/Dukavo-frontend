import { onUnmounted } from 'vue'
import { LANGUAGES } from '@/i18n/languages'

/**
 * Document metadata for the public marketing pages.
 *
 * The app deliberately has no head-management dependency. This composes the
 * handful of tags that actually matter — title, description, canonical, Open
 * Graph, Twitter card, robots and optional JSON-LD — and removes anything it
 * created when the page unmounts, so public metadata cannot leak into the
 * authenticated app.
 */

const BASE_TITLE = 'Dukavo'
const BASE_DESCRIPTION =
  'Dukavo brings catalogue, per-store inventory, orders and customer conversations into one workspace, with a public storefront and optional AI-assisted drafting.'
const DEFAULT_OG_IMAGE = '/og-image.png'
const JSON_LD_ID = 'seo-structured-data'

export interface SeoAlternate {
  hreflang: string
  href: string
}

export interface SeoInput {
  title?: string | null
  description?: string | null
  canonical?: string | null
  image?: string | null
  type?: 'website' | 'article'
  noindex?: boolean
  /** Other language versions of this page, advertised with `hreflang`. */
  alternates?: SeoAlternate[]
  jsonLd?: Record<string, unknown> | Record<string, unknown>[] | null
}

interface CreatedTag {
  element: Element
  previous: string | null
}

type Remember = (element: Element, previous: string | null) => void

/**
 * Public language links. The app ships two catalogues and `?locale=` selects
 * one, so these alternates describe real, reachable URLs.
 */
function defaultAlternates(): SeoAlternate[] {
  const path = `${window.location.origin}${window.location.pathname}`
  return LANGUAGES.map(({ code }) => ({ hreflang: code, href: `${path}?locale=${code}` }))
}

function namedMeta(name: string, content: string | null, remember: Remember): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', name)
    document.head.appendChild(tag)
    remember(tag, null)
  }
  if (content === null) {
    tag.removeAttribute('content')
  } else {
    tag.setAttribute('content', content)
  }
}

function propertyMeta(property: string, content: string | null, remember: Remember): void {
  let tag = document.head.querySelector<HTMLMetaElement>(`meta[property="${property}"]`)
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('property', property)
    document.head.appendChild(tag)
    remember(tag, null)
  }
  if (content === null) {
    tag.removeAttribute('content')
  } else {
    tag.setAttribute('content', content)
  }
}

function canonicalTag(href: string | null, remember: Remember): void {
  let tag = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!tag) {
    tag = document.createElement('link')
    tag.setAttribute('rel', 'canonical')
    document.head.appendChild(tag)
    remember(tag, null)
  }
  if (href === null) {
    tag.removeAttribute('href')
  } else {
    tag.setAttribute('href', href)
  }
}

export function useSeo(): { set: (input: SeoInput) => void } {
  const created: CreatedTag[] = []
  let jsonLdElement: Element | null = null
  let alternateLinks: Element[] = []

  function remember(element: Element, previous: string | null): void {
    created.push({ element, previous })
  }

  const previousTitle = typeof document !== 'undefined' ? document.title : BASE_TITLE
  const previousDescription =
    typeof document !== 'undefined'
      ? (document.querySelector<HTMLMetaElement>('meta[name="description"]')?.getAttribute('content') ??
        BASE_DESCRIPTION)
      : BASE_DESCRIPTION

  function setJsonLd(data: SeoInput['jsonLd']): void {
    document.getElementById(JSON_LD_ID)?.remove()
    jsonLdElement = null

    if (!data) return

    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.id = JSON_LD_ID
    script.textContent = JSON.stringify(data)
    document.head.appendChild(script)
    jsonLdElement = script
  }

  /**
   * Language alternates are recomputed from scratch on every `set` call: a
   * language switch must not leave the previous language's `hreflang` links in
   * the head pointing at stale slugs.
   */
  function setAlternates(alternates: SeoAlternate[]): void {
    for (const link of alternateLinks) {
      link.remove()
    }
    alternateLinks = []

    for (const alternate of alternates) {
      const link = document.createElement('link')
      link.setAttribute('rel', 'alternate')
      link.setAttribute('hreflang', alternate.hreflang)
      link.setAttribute('href', alternate.href)
      document.head.appendChild(link)
      alternateLinks.push(link)
    }
  }

  function set(input: SeoInput): void {
    if (typeof document === 'undefined') {
      return
    }

    const title = input.title?.trim()
    document.title = !title
      ? previousTitle || BASE_TITLE
      : title === BASE_TITLE
        ? BASE_TITLE
        : `${title} · ${BASE_TITLE}`

    const description = input.description?.trim() || BASE_DESCRIPTION
    namedMeta('description', description, remember)
    namedMeta('robots', input.noindex ? 'noindex, nofollow' : 'index, follow', remember)

    const path = `${window.location.origin}${window.location.pathname}`
    const activeLocale = document.documentElement.lang
    const canonicalHref =
      activeLocale && activeLocale !== 'en' ? `${path}?locale=${activeLocale}` : path
    const href = input.canonical ?? canonicalHref
    canonicalTag(href, remember)
    setAlternates(input.alternates ?? defaultAlternates())

    // A page that does not supply its own artwork still needs a share card, so
    // the default image is resolved against the current origin rather than
    // left out (which would make every share render a bare link).
    const image = input.image?.trim() || `${window.location.origin}${DEFAULT_OG_IMAGE}`

    propertyMeta('og:title', document.title, remember)
    propertyMeta('og:description', description, remember)
    propertyMeta('og:type', input.type ?? 'website', remember)
    propertyMeta('og:url', href, remember)
    propertyMeta('og:site_name', BASE_TITLE, remember)
    propertyMeta('og:locale', document.documentElement.lang === 'ar' ? 'ar' : 'en_US', remember)
    propertyMeta('og:image', image, remember)
    propertyMeta('og:image:alt', `${BASE_TITLE} — ${description}`, remember)

    namedMeta('twitter:card', 'summary_large_image', remember)
    namedMeta('twitter:title', document.title, remember)
    namedMeta('twitter:description', description, remember)
    namedMeta('twitter:image', image, remember)

    setJsonLd(input.jsonLd)
  }

  onUnmounted(() => {
    if (typeof document === 'undefined') {
      return
    }

    for (const tag of created.reverse()) {
      if (tag.previous === null) {
        tag.element.remove()
      } else if (tag.element instanceof HTMLMetaElement) {
        tag.element.setAttribute('content', tag.previous)
      }
    }
    created.length = 0

    if (jsonLdElement?.isConnected) {
      jsonLdElement.remove()
    }
    jsonLdElement = null

    setAlternates([])

    document.title = previousTitle || BASE_TITLE
    namedMeta('description', previousDescription, () => undefined)
  })

  return { set }
}
