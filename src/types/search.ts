/**
 * The Universal Search response contract.
 *
 * The backend resolves the context, the tenant and the caller's permissions;
 * the client only chooses which route tier to call. Everything here is a
 * read-only view of that answer, so a palette cannot invent a destination:
 * a hit without `url` is never rendered as navigable.
 */

export type SearchContext = 'public' | 'tenant' | 'platform'

export interface SearchHit {
  id: string
  type: string
  title: string
  subtitle?: string
  description?: string
  url?: string
  icon?: string
  score?: number
  badge?: string
  requires_confirmation?: boolean
  meta?: Record<string, string>
}

export interface SearchGroup {
  key: string
  label: string
  icon?: string | null
  total: number
  results: SearchHit[]
}

export interface SearchMeta {
  ai?: {
    enabled?: boolean
  }
  degraded?: string[]
}

export interface SearchResponse {
  query: string
  context: SearchContext
  locale: string
  total: number
  took_ms: number
  groups: SearchGroup[]
  meta?: SearchMeta | null
}

export interface SearchSuggestion {
  id: string
  type: string
  group: string
  group_label: string
  title: string
  subtitle?: string
  url?: string
  icon?: string
}

export interface SearchSuggestionsResponse {
  query: string
  context: SearchContext
  locale: string
  suggestions: SearchSuggestion[]
  took_ms: number
}

/** The dedicated command endpoint returns the same shape as a result hit. */
export interface SearchCommandsResponse {
  context: SearchContext
  locale: string
  commands: SearchHit[]
}

export interface SearchAiResponse {
  enabled: boolean
  available: boolean
  intent: string | null
  supported: boolean
  fallback: boolean
  message: string
  data: Record<string, unknown> | null
  results: SearchResponse | null
}
