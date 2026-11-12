import { api } from '@/lib/axiosClient'
import { currentLocale } from '@/i18n'
import type { Paginated } from '@/types/api'
import type {
  HelpArticle,
  HelpArticleSummary,
  HelpCategorySummary,
  HelpFeedbackPayload,
  HelpSearchResponse,
} from '@/types/help'

/**
 * The Help Center reader API.
 *
 * There are two halves of the same surface: `/public/help/*` for anonymous
 * visitors of the marketing site, and `/help/*` for signed-in readers, which
 * the server widens to their visibility tier (authenticated, merchants,
 * platform). The resources are identical, so the pages share these types and
 * only pick the half that matches their audience — a marketing page must
 * never call the authenticated half, because that would 401 for a guest.
 *
 * Copy is resolved to the request language by the server (canonical English,
 * legacy `_ar` columns, approved ledger translations), so the client sends
 * the locale explicitly and never re-implements the fallback rule.
 */

/**
 * The active language, sent explicitly as well as via `Accept-Language`.
 *
 * Public resources resolve their copy from the request locale. The header is
 * what the server reads; the query parameter is what any upstream cache keys
 * on, so a language switch can never be answered from an English cache entry
 * (or vice versa).
 */
function localeParams(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return { locale: currentLocale.value, ...extra }
}

export interface HelpArticleListParams {
  page?: number
  per_page?: number
  category?: string
  tag?: string
  featured?: boolean
  popular?: boolean
}

export interface HelpSearchParams {
  q: string
  per_page?: number
}

/* ---------------------------------------------------- anonymous readers */

/** Categories the visitor may browse, each with its visible article count. */
export function fetchPublicHelpCategories(): Promise<HelpCategorySummary[]> {
  return api.get<HelpCategorySummary[]>('/public/help/categories', localeParams())
}

/** Published articles the visitor may read, with optional filters. */
export function fetchPublicHelpArticles(
  params: HelpArticleListParams = {},
): Promise<Paginated<HelpArticleSummary>> {
  return api.list<HelpArticleSummary>(
    '/public/help/articles',
    localeParams(params as Record<string, unknown>),
  )
}

/**
 * A published article by slug. A draft, an unknown slug or an article above
 * the visitor's tier is a 404, which the page renders as a "not found" state
 * rather than an error.
 */
export function fetchPublicHelpArticle(slug: string): Promise<HelpArticle> {
  return api.get<HelpArticle>(`/public/help/articles/${slug}`, localeParams())
}

/** Type-ahead search over titles, excerpts, bodies and tags, in both languages. */
export function searchPublicHelp(params: HelpSearchParams): Promise<HelpSearchResponse> {
  return api.get<HelpSearchResponse>(
    '/public/help/search',
    localeParams({
      q: params.q,
      ...(params.per_page != null && { per_page: params.per_page }),
    }),
  )
}

/**
 * An anonymous "was this helpful?" answer. The server deduplicates by a
 * salted IP fingerprint (the raw address is never stored) and answers 2xx
 * whether the vote was new or already recorded, so the page only reports
 * that the answer was received.
 */
export function submitPublicHelpFeedback(
  slug: string,
  payload: HelpFeedbackPayload,
): Promise<void> {
  return api.post<void>(`/public/help/articles/${slug}/feedback`, payload)
}

/* ----------------------------------------------------- signed-in readers */

/** Categories the signed-in reader may browse, widened to their tier. */
export function fetchHelpCategories(): Promise<HelpCategorySummary[]> {
  return api.get<HelpCategorySummary[]>('/help/categories', localeParams())
}

/** Published articles the signed-in reader may read, with optional filters. */
export function fetchHelpArticles(
  params: HelpArticleListParams = {},
): Promise<Paginated<HelpArticleSummary>> {
  return api.list<HelpArticleSummary>(
    '/help/articles',
    localeParams(params as Record<string, unknown>),
  )
}

/**
 * A published article by slug for a signed-in reader, including guides only
 * merchants or platform operators may read. Unknown or restricted slugs are a
 * 404, rendered as a "not found" state.
 */
export function fetchHelpArticle(slug: string): Promise<HelpArticle> {
  return api.get<HelpArticle>(`/help/articles/${slug}`, localeParams())
}

/** Type-ahead search within the signed-in reader's tier. */
export function searchHelp(params: HelpSearchParams): Promise<HelpSearchResponse> {
  return api.get<HelpSearchResponse>(
    '/help/search',
    localeParams({
      q: params.q,
      ...(params.per_page != null && { per_page: params.per_page }),
    }),
  )
}

/**
 * A signed-in "was this helpful?" answer. Deduplicated by account, so the same
 * person cannot stack a vote from several devices.
 */
export function submitHelpFeedback(slug: string, payload: HelpFeedbackPayload): Promise<void> {
  return api.post<void>(`/help/articles/${slug}/feedback`, payload)
}
