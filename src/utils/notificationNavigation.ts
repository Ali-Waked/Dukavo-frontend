/**
 * Resolve a notification destination to something safe to hand to the router.
 *
 * The destination is authored by the server, but treating it as trusted would
 * make a compromised or mistaken notification an open redirect. Only an
 * in-app path (`/orders/123`) or an absolute URL on this exact origin is
 * accepted; protocol-relative (`//evil.example`) and external URLs are refused
 * and the user simply gets no navigation.
 */
export function safeNotificationPath(raw: string | null | undefined): string | null {
  if (!raw) {
    return null
  }

  const value = raw.trim()

  if (value.length === 0) {
    return null
  }

  // A destination is either an in-app path or an absolute http(s) URL. A bare
  // relative string would resolve against the current page and could point at
  // an unrelated screen, so it is not treated as navigation.
  if (!value.startsWith('/') && !/^https?:\/\//i.test(value)) {
    return null
  }

  // A single leading slash is an app path. `//` is protocol-relative and
  // belongs to another host, so it is not in-app navigation.
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value
  }

  try {
    const url = new URL(value, window.location.origin)

    if (url.origin === window.location.origin && /^https?:$/.test(url.protocol)) {
      return `${url.pathname}${url.search}${url.hash}`
    }
  } catch {
    // A malformed destination is never worth an exception in the UI.
  }

  return null
}
