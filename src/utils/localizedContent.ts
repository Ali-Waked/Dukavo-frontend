import type { Locale } from '@/types/enums'
import type { FaqEntry, NewsletterArticle, NewsletterSummary } from '@/types/marketing'

/**
 * Client-side language selection for public content.
 *
 * Public marketing reads normally arrive already resolved by the API: the
 * request advertises the active locale and the resource returns the matching
 * `title`/`excerpt`/`question`/`answer`. A record that still carries both
 * language columns (the admin resources, or a cached payload from an older
 * deployment) is handled here too, with the same rule the server uses:
 * prefer the active language, then fall back to the other one rather than
 * showing an empty card.
 */

type MaybeLocalized = string | null | undefined

/**
 * Pick the best available copy for `locale`.
 *
 * A blank string is treated as missing — a half-filled translation should not
 * make a blog title disappear. `base` is the English column by convention and
 * `translated` the Arabic one, matching the API.
 */
export function pickLocalized(base: MaybeLocalized, translated: MaybeLocalized, locale: Locale | string): string {
  const english = base?.trim() ?? ''
  const arabic = translated?.trim() ?? ''

  if (locale === 'ar') {
    return arabic || english
  }

  return english || arabic
}

export function localizedNewsletterTitle(
  edition: Pick<NewsletterSummary, 'title' | 'title_ar'>,
  locale: Locale | string,
): string {
  return pickLocalized(edition.title, edition.title_ar, locale)
}

export function localizedNewsletterExcerpt(
  edition: Pick<NewsletterSummary, 'excerpt' | 'excerpt_ar'>,
  locale: Locale | string,
): string {
  return pickLocalized(edition.excerpt, edition.excerpt_ar, locale)
}

export function localizedArticleBody(
  article: Pick<NewsletterArticle, 'body' | 'body_ar'>,
  locale: Locale | string,
): string {
  return pickLocalized(article.body, article.body_ar, locale)
}

export function localizedFaqQuestion(
  entry: Pick<FaqEntry, 'question' | 'question_ar'>,
  locale: Locale | string,
): string {
  return pickLocalized(entry.question, entry.question_ar, locale)
}

export function localizedFaqAnswer(
  entry: Pick<FaqEntry, 'answer' | 'answer_ar'>,
  locale: Locale | string,
): string {
  return pickLocalized(entry.answer, entry.answer_ar, locale)
}

/**
 * The direction a piece of content should render in.
 *
 * Resolved content carries the language it was answered in. When that is
 * missing, the interface direction is the safe fallback — never a hardcoded
 * RTL/LTR value, which is what made Latin copy render with Arabic punctuation.
 */
export function contentDirection(
  contentLocale: string | null | undefined,
  interfaceDirection: 'rtl' | 'ltr',
): 'rtl' | 'ltr' {
  if (contentLocale === 'ar') return 'rtl'
  if (contentLocale === 'en') return 'ltr'
  return interfaceDirection
}
