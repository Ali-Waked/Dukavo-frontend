import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  HelpArticleListRecord,
  HelpArticlePayload,
  HelpArticleRecord,
  HelpArticleStatus,
  HelpArticleVisibility,
  HelpCategoryPayload,
  HelpCategoryRecord,
  HelpFeedbackRecord,
  HelpHelpfulnessAnalytics,
  HelpOverviewAnalytics,
  HelpSearchAnalytics,
  HelpTagPayload,
  HelpTagRecord,
} from '@/types/help'
import type { SlugCheckResult } from '@/composables/useSlugAvailability'

/**
 * Platform administration of the Help Center — categories, articles, tags,
 * feedback review and analytics.
 *
 * These routes sit under `/api/v1/platform/help/*` and require the platform
 * role (the router guard enforces it; the sidebar only renders them for
 * platform operators). Editorial state changes (publish, unpublish, archive,
 * restore) are explicit actions rather than field edits so the audit trail
 * records the decision.
 */

/* ----------------------------------------------------------- categories */

export interface IndexHelpCategoryParams {
  page?: number
  per_page?: number
  search?: string
}

export function fetchHelpCategories(
  params: IndexHelpCategoryParams = {},
): Promise<Paginated<HelpCategoryRecord>> {
  return api.list<HelpCategoryRecord>('/platform/help/categories', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchHelpCategory(id: number): Promise<HelpCategoryRecord> {
  return api.get<HelpCategoryRecord>(`/platform/help/categories/${id}`)
}

export function createHelpCategory(payload: HelpCategoryPayload): Promise<HelpCategoryRecord> {
  return api.post<HelpCategoryRecord>('/platform/help/categories', payload)
}

export function updateHelpCategory(
  id: number,
  payload: Partial<HelpCategoryPayload>,
): Promise<HelpCategoryRecord> {
  return api.patch<HelpCategoryRecord>(`/platform/help/categories/${id}`, payload)
}

/**
 * Deleting a category that still holds articles is refused (409) — archiving
 * is the way to retire one, because it never strands the articles.
 */
export function deleteHelpCategory(id: number): Promise<void> {
  return api.delete<void>(`/platform/help/categories/${id}`)
}

/** Persist a chosen category order; the reader surfaces follow it. */
export function reorderHelpCategories(ids: number[]): Promise<HelpCategoryRecord[]> {
  return api.post<HelpCategoryRecord[]>('/platform/help/categories/reorder', { ids })
}

export function checkHelpCategorySlug(slug: string, ignore?: number): Promise<SlugCheckResult> {
  return api.get<SlugCheckResult>('/platform/help/categories/slug-availability', {
    slug,
    ignore,
  })
}

/* ------------------------------------------------------------ articles */

export interface IndexHelpArticleParams {
  page?: number
  per_page?: number
  search?: string
  status?: HelpArticleStatus
  visibility?: HelpArticleVisibility
  category?: number
}

export function fetchHelpArticles(
  params: IndexHelpArticleParams = {},
): Promise<Paginated<HelpArticleListRecord>> {
  return api.list<HelpArticleListRecord>('/platform/help/articles', {
    ...(params as Record<string, unknown>),
  })
}

export function fetchHelpArticle(id: number): Promise<HelpArticleRecord> {
  return api.get<HelpArticleRecord>(`/platform/help/articles/${id}`)
}

/**
 * Build the multipart body for a create or replace.
 *
 * A cover is a file, so the whole form goes as `multipart/form-data`. Empty
 * optional values are omitted rather than sent as empty strings, which would
 * otherwise defeat a rule such as `nullable|url`.
 */
function helpArticleFormData(payload: Partial<HelpArticlePayload>): FormData {
  const form = new FormData()

  if (payload.category_id != null) {
    form.append('category_id', String(payload.category_id))
  }

  if (payload.title != null) {
    form.append('title', payload.title)
  }

  if (payload.title_ar != null) {
    form.append('title_ar', payload.title_ar)
  }

  if (payload.slug) {
    form.append('slug', payload.slug)
  }

  if (payload.excerpt != null) {
    form.append('excerpt', payload.excerpt)
  }

  if (payload.excerpt_ar != null) {
    form.append('excerpt_ar', payload.excerpt_ar)
  }

  if (payload.body != null) {
    form.append('body', payload.body)
  }

  if (payload.body_ar != null) {
    form.append('body_ar', payload.body_ar)
  }

  if (payload.video_url) {
    form.append('video_url', payload.video_url)
  }

  if (payload.status) {
    form.append('status', payload.status)
  }

  if (payload.visibility) {
    form.append('visibility', payload.visibility)
  }

  if (payload.is_featured != null) {
    form.append('is_featured', payload.is_featured ? '1' : '0')
  }

  if (payload.sort_order != null) {
    form.append('sort_order', String(payload.sort_order))
  }

  if (payload.meta_title != null) {
    form.append('meta_title', payload.meta_title)
  }

  if (payload.meta_title_ar != null) {
    form.append('meta_title_ar', payload.meta_title_ar)
  }

  if (payload.meta_description != null) {
    form.append('meta_description', payload.meta_description)
  }

  if (payload.meta_description_ar != null) {
    form.append('meta_description_ar', payload.meta_description_ar)
  }

  if (payload.meta_keywords != null) {
    form.append('meta_keywords', payload.meta_keywords)
  }

  for (const tag of payload.tags ?? []) {
    form.append('tags[]', String(tag))
  }

  for (const relatedId of payload.related_article_ids ?? []) {
    form.append('related_article_ids[]', String(relatedId))
  }

  if (payload.cover_image) {
    form.append('cover_image', payload.cover_image)
  }

  if (payload.remove_cover) {
    form.append('remove_cover', '1')
  }

  return form
}

export function createHelpArticle(payload: HelpArticlePayload): Promise<HelpArticleRecord> {
  return payload.cover_image
    ? api.post<HelpArticleRecord>('/platform/help/articles', helpArticleFormData(payload))
    : api.post<HelpArticleRecord>('/platform/help/articles', payload)
}

/**
 * Save an article.
 *
 * A multipart body cannot be sent as a real PATCH — PHP only parses uploaded
 * files for POST — so when a cover is involved the request is spoofed with
 * `_method=PATCH`. Without a file the plain JSON PATCH is used.
 */
export function updateHelpArticle(
  id: number,
  payload: Partial<HelpArticlePayload>,
): Promise<HelpArticleRecord> {
  if (payload.cover_image || payload.remove_cover) {
    const form = helpArticleFormData(payload)
    form.append('_method', 'PATCH')

    return api.post<HelpArticleRecord>(`/platform/help/articles/${id}`, form)
  }

  return api.patch<HelpArticleRecord>(`/platform/help/articles/${id}`, payload)
}

export function deleteHelpArticle(id: number): Promise<void> {
  return api.delete<void>(`/platform/help/articles/${id}`)
}

/* ----------------------------------------------- editorial transitions */

export function publishHelpArticle(id: number): Promise<HelpArticleRecord> {
  return api.post<HelpArticleRecord>(`/platform/help/articles/${id}/publish`)
}

export function unpublishHelpArticle(id: number): Promise<HelpArticleRecord> {
  return api.post<HelpArticleRecord>(`/platform/help/articles/${id}/unpublish`)
}

export function archiveHelpArticle(id: number): Promise<HelpArticleRecord> {
  return api.post<HelpArticleRecord>(`/platform/help/articles/${id}/archive`)
}

/** Restore returns the article to a draft; it never goes straight back live. */
export function restoreHelpArticle(id: number): Promise<HelpArticleRecord> {
  return api.post<HelpArticleRecord>(`/platform/help/articles/${id}/restore`)
}

export function checkHelpArticleSlug(slug: string, ignore?: number): Promise<SlugCheckResult> {
  return api.get<SlugCheckResult>('/platform/help/articles/slug-availability', {
    slug,
    ignore,
  })
}

export interface UploadedHelpImage {
  path: string
  url: string
}

/**
 * Upload an inline article image.
 *
 * The returned URL is embedded in the body; the server keeps the file on its
 * own public disk. The editor never sends base64 or talks to a third-party
 * host.
 */
export function uploadHelpContentImage(file: File): Promise<UploadedHelpImage> {
  const form = new FormData()
  form.append('image', file)

  return api.post<UploadedHelpImage>('/platform/help/articles/content-images', form)
}

/* ---------------------------------------------------------------- tags */

export interface IndexHelpTagParams {
  page?: number
  per_page?: number
  search?: string
}

export function fetchHelpTags(params: IndexHelpTagParams = {}): Promise<Paginated<HelpTagRecord>> {
  return api.list<HelpTagRecord>('/platform/help/tags', { ...(params as Record<string, unknown>) })
}

export function fetchHelpTag(id: number): Promise<HelpTagRecord> {
  return api.get<HelpTagRecord>(`/platform/help/tags/${id}`)
}

export function createHelpTag(payload: HelpTagPayload): Promise<HelpTagRecord> {
  return api.post<HelpTagRecord>('/platform/help/tags', payload)
}

export function updateHelpTag(id: number, payload: Partial<HelpTagPayload>): Promise<HelpTagRecord> {
  return api.patch<HelpTagRecord>(`/platform/help/tags/${id}`, payload)
}

/**
 * Deleting a tag removes the link, never the articles carrying it.
 */
export function deleteHelpTag(id: number): Promise<void> {
  return api.delete<void>(`/platform/help/tags/${id}`)
}

/* ------------------------------------------------------------ feedback */

export interface IndexHelpFeedbackParams {
  page?: number
  per_page?: number
  article?: number
  helpful?: boolean
  has_comment?: boolean
  search?: string
}

/** The "was this helpful?" review list, newest answers first. */
export function fetchHelpFeedback(
  params: IndexHelpFeedbackParams = {},
): Promise<Paginated<HelpFeedbackRecord>> {
  return api.list<HelpFeedbackRecord>('/platform/help/feedback', {
    ...(params as Record<string, unknown>),
  })
}

/** The comment-only review queue: readers who said *why* it failed them. */
export function fetchHelpFeedbackComments(
  params: Omit<IndexHelpFeedbackParams, 'has_comment' | 'helpful' | 'search'> = {},
): Promise<HelpFeedbackRecord[]> {
  return api.get<HelpFeedbackRecord[]>('/platform/help/feedback/comments', {
    ...(params as Record<string, unknown>),
  })
}

/**
 * Remove an abusive or accidental vote. The server reconciles the article's
 * counters inside the same transaction, so the helpfulness numbers never
 * drift.
 */
export function deleteHelpFeedback(id: number): Promise<void> {
  return api.delete<void>(`/platform/help/feedback/${id}`)
}

/* ----------------------------------------------------------- analytics */

export interface HelpAnalyticsParams {
  days?: number
  limit?: number
}

/**
 * The headline numbers plus the two maintenance queues: categories with
 * nothing in them, and the articles the team most recently touched. Every
 * figure is a real aggregate — nothing is estimated or fabricated.
 */
export function fetchHelpAnalyticsOverview(
  params: HelpAnalyticsParams = {},
): Promise<HelpOverviewAnalytics> {
  return api.get<HelpOverviewAnalytics>('/platform/help/analytics/overview', {
    ...(params as Record<string, unknown>),
  })
}

/** What readers search for, and what they cannot find. */
export function fetchHelpAnalyticsSearches(
  params: HelpAnalyticsParams = {},
): Promise<HelpSearchAnalytics> {
  return api.get<HelpSearchAnalytics>('/platform/help/analytics/searches', {
    ...(params as Record<string, unknown>),
  })
}

/** Most-read guides and the ones readers mark unhelpful often enough to rewrite. */
export function fetchHelpAnalyticsHelpfulness(
  params: HelpAnalyticsParams = {},
): Promise<HelpHelpfulnessAnalytics> {
  return api.get<HelpHelpfulnessAnalytics>('/platform/help/analytics/helpfulness', {
    ...(params as Record<string, unknown>),
  })
}
