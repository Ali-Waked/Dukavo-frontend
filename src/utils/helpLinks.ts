/**
 * Contextual deep-links into the workspace Help Center.
 *
 * Workspace screens never hard-code an article slug — platform-managed content
 * can be renamed, re-tiered or archived at any time, and a stale link would
 * land on a 404. Instead they link to the Help Center with a search term, and
 * whatever guides exist for that topic *right now* are what the reader sees.
 */

/**
 * The Help Center URL for a topic: `/support?q=…` by default.
 *
 * The term is URL-encoded because topics are written by developers in screens
 * across the app and can contain spaces or non-Latin characters. An empty or
 * blank topic degrades to the Help Center home rather than a `?q=` with
 * nothing behind it.
 */
export function supportSearchHref(topic: string, basePath = '/support'): string {
  const term = topic.trim()

  return term === '' ? basePath : `${basePath}?q=${encodeURIComponent(term)}`
}
