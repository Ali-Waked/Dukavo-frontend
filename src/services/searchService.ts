import { api } from '@/lib/axiosClient'
import { currentLocale } from '@/i18n'
import type {
  SearchAiResponse,
  SearchCommandsResponse,
  SearchContext,
  SearchResponse,
  SearchSuggestionsResponse,
} from '@/types/search'

/**
 * The Universal Search API.
 *
 * Each public function takes the route tier explicitly. The caller never sends
 * a tenant id, a role or a permission: the server derives those from the route
 * group and the authenticated session. The only client-chosen inputs are the
 * query, the display language, an optional result cap and an optional provider
 * filter that can only narrow the answer.
 */

export interface SearchParams {
  q: string
  limit?: number
  includeCommands?: boolean
  types?: string[]
}

export interface SuggestionParams {
  q: string
  limit?: number
  types?: string[]
}

function basePath(context: SearchContext): string {
  return `/${context}/search`
}

function localeParams(): Record<string, string> {
  return { locale: currentLocale.value }
}

function searchParams(params: SearchParams): Record<string, unknown> {
  return {
    ...localeParams(),
    q: params.q,
    limit: params.limit,
    include_commands: params.includeCommands === false ? 0 : undefined,
    types: params.types?.length ? params.types : undefined,
  }
}

/** Ranked, grouped results for the palette. */
export function search(
  context: SearchContext,
  params: SearchParams,
): Promise<SearchResponse> {
  return api.get<SearchResponse>(basePath(context), searchParams(params))
}

/** Flattened type-ahead rows built from the same ranked result set. */
export function fetchSuggestions(
  context: SearchContext,
  params: SuggestionParams,
): Promise<SearchSuggestionsResponse> {
  return api.get<SearchSuggestionsResponse>(`${basePath(context)}/suggestions`, {
    ...localeParams(),
    q: params.q,
    limit: params.limit,
    types: params.types?.length ? params.types : undefined,
  })
}

/**
 * Every navigation command the caller may use.
 *
 * The endpoint does not need a query: an empty palette is a list of shortcuts,
 * not an empty screen. The server filters the catalogue by the same permission
 * slugs the router enforces.
 */
export function fetchCommands(context: SearchContext): Promise<SearchCommandsResponse> {
  return api.get<SearchCommandsResponse>(`${basePath(context)}/commands`, localeParams())
}

/**
 * The optional assisted-query layer.
 *
 * Not used by the palette yet: ordinary search must keep working with AI
 * disabled, and the endpoint itself falls back to the standard result set when
 * no supported operational intent is recognised.
 */
export function askAssistant(
  context: SearchContext,
  params: SearchParams,
): Promise<SearchAiResponse> {
  return api.get<SearchAiResponse>(`${basePath(context)}/ai`, searchParams(params))
}
