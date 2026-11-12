/**
 * Help Center & Knowledge Base: every shape mirrors a Laravel resource on the
 * server.
 *
 * The reader types (`HelpCategorySummary`, `HelpArticleSummary`,
 * `HelpArticle`) carry copy already resolved to the request language — the
 * server resolves the fallbacks (canonical English, legacy `_ar` columns,
 * approved ledger translations), so no client repeats that rule. The admin
 * types carry the raw English/Arabic columns for editing.
 */
import type { HelpArticleStatus, HelpArticleVisibility } from '@/types/enums'

// Re-exported for the admin pages and services, which pick the shapes up from
// this module alongside the records they describe.
export type { HelpArticleStatus, HelpArticleVisibility }

/* ------------------------------------------------------ reader surface */

export interface HelpCategorySummary {
  id: number
  slug: string
  /** Resolved to the reader's language by the server. */
  name: string
  description: string | null
  icon: string | null
  is_featured: boolean
  /** How many articles the *viewer* may read in this category. */
  article_count: number
}

/** A category or tag reference embedded in an article summary. */
export interface HelpArticleCategoryRef {
  slug: string
  name: string
  icon: string | null
}

export interface HelpArticleTagRef {
  slug: string
  name: string
}

export interface HelpArticleSummary {
  id: number
  slug: string
  /** The slug the reader's language should link to (localized when approved). */
  localized_slug: string
  title: string
  excerpt: string | null
  cover_image_url: string | null
  category?: HelpArticleCategoryRef
  tags?: HelpArticleTagRef[]
  is_featured: boolean
  reading_minutes: number
  view_count: number
  /** Helpful share of votes, or null before the first vote. */
  helpfulness: number | null
  published_at: string | null
  updated_at?: string | null
  /** The language this copy was actually resolved into ('en' on fallback). */
  locale?: string
}

/** A bare link target: previous/next neighbours and related reading. */
export interface HelpArticleLink {
  slug: string
  title: string
}

export interface HelpArticleRelatedLink extends HelpArticleLink {
  excerpt: string | null
}

export interface HelpArticle extends HelpArticleSummary {
  /** Sanitised HTML (server-side allow-list), safe to render as markup. */
  body: string
  video_url: string | null
  author?: { id: number; name: string } | null
  helpful_count: number
  unhelpful_count: number
  meta_title: string | null
  meta_description: string | null
  meta_keywords: string | null
  related_articles: HelpArticleRelatedLink[]
  previous: HelpArticleLink | null
  next: HelpArticleLink | null
}

export interface HelpSearchResponse {
  query: string
  articles: HelpArticleSummary[]
  categories: HelpCategorySummary[]
}

export interface HelpFeedbackPayload {
  helpful: boolean
  comment?: string | null
}

/* ------------------------------------------------------- admin surface */

export interface HelpCategoryRecord {
  id: number
  name: string
  name_ar: string | null
  slug: string
  description: string | null
  description_ar: string | null
  icon: string | null
  sort_order: number
  is_active: boolean
  is_featured: boolean
  article_count: number
  created_at?: string | null
  updated_at?: string | null
}

export interface HelpCategoryPayload {
  name: string
  name_ar?: string | null
  slug?: string | null
  description?: string | null
  description_ar?: string | null
  icon?: string | null
  sort_order?: number
  is_active?: boolean
  is_featured?: boolean
}

export interface HelpTagRecord {
  id: number
  name: string
  name_ar: string | null
  slug: string
  article_count: number
  created_at?: string | null
}

export interface HelpTagPayload {
  name: string
  name_ar?: string | null
}

/** The admin article list row — identity and editorial state, never the body. */
export interface HelpArticleListRecord {
  id: number
  category_id: number | null
  category?: { id: number; name: string; slug: string }
  title: string
  title_ar: string | null
  slug: string
  excerpt: string | null
  status: HelpArticleStatus
  visibility: HelpArticleVisibility
  is_featured: boolean
  sort_order: number
  view_count: number
  helpful_count: number
  unhelpful_count: number
  helpfulness: number | null
  published_at: string | null
  updated_at?: string | null
}

export interface HelpArticleTagRecord {
  id: number
  name: string
  name_ar: string | null
  slug: string
}

/** The full article for the edit form, raw columns in both languages. */
export interface HelpArticleRecord extends HelpArticleListRecord {
  author?: { id: number; name: string } | null
  excerpt_ar: string | null
  body: string
  body_ar: string | null
  cover_image_url: string | null
  video_url: string | null
  meta_title: string | null
  meta_title_ar: string | null
  meta_description: string | null
  meta_description_ar: string | null
  meta_keywords: string | null
  tags?: HelpArticleTagRecord[]
  /** Ordered ids of curated related articles, present when the relation is loaded. */
  related_article_ids?: number[]
  created_at?: string | null
}

export interface HelpArticlePayload {
  category_id: number | null
  title: string
  title_ar?: string | null
  slug?: string | null
  excerpt?: string | null
  excerpt_ar?: string | null
  body: string
  body_ar?: string | null
  video_url?: string | null
  status?: HelpArticleStatus
  visibility?: HelpArticleVisibility
  is_featured?: boolean
  sort_order?: number
  meta_title?: string | null
  meta_title_ar?: string | null
  meta_description?: string | null
  meta_description_ar?: string | null
  meta_keywords?: string | null
  /** Tag ids to attach — the picker reads the managed tag list. */
  tags?: number[]
  /** Ordered ids of articles to list as related reading. */
  related_article_ids?: number[]
  /** A replacement cover; absent leaves the current one in place. */
  cover_image?: File | null
  /** Explicitly clears the cover when no replacement is supplied. */
  remove_cover?: boolean
}

export interface HelpFeedbackRecord {
  id: number
  article?: { id: number; title: string; slug: string }
  user?: { id: number; name: string } | null
  helpful: boolean
  comment: string | null
  created_at: string | null
}

/* ---------------------------------------------------------- analytics */

export interface HelpAnalyticsTotals {
  categories: number
  active_categories: number
  articles: number
  published_articles: number
  by_status: Record<HelpArticleStatus, number>
  by_visibility: Record<HelpArticleVisibility, number>
  published_views: number
  helpful_votes: number
  unhelpful_votes: number
  helpfulness_ratio: number | null
  searches_last_window: number
}

export interface HelpAnalyticsCategoryRef {
  id: number
  name: string
  slug: string
}

export interface HelpAnalyticsArticleRef {
  id: number
  title: string
  slug: string
  status: HelpArticleStatus
  visibility: HelpArticleVisibility
  category: string | null
  updated_at: string | null
}

export interface HelpOverviewAnalytics {
  totals: HelpAnalyticsTotals
  empty_categories: HelpAnalyticsCategoryRef[]
  recently_updated: HelpAnalyticsArticleRef[]
}

export interface HelpPopularSearch {
  term: string
  searches: number
  results: number
}

export interface HelpZeroResultSearch {
  term: string
  searches: number
}

export interface HelpSearchAnalytics {
  days: number
  popular: HelpPopularSearch[]
  zero_results: HelpZeroResultSearch[]
}

export interface HelpHelpfulnessRow {
  id: number
  title: string
  slug: string
  category: string | null
  view_count: number
  helpful_count: number
  unhelpful_count: number
  helpfulness: number | null
}

export interface HelpHelpfulnessAnalytics {
  most_read: HelpHelpfulnessRow[]
  least_helpful: HelpHelpfulnessRow[]
}
