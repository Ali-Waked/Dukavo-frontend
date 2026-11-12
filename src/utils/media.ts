import { apiOrigin } from '@/lib/axiosClient'

const ABSOLUTE_PATTERN = /^(?:[a-z][a-z\d+\-.]*:)?\/\//i

/**
 * Resolve a media path returned by the API into something the browser can load.
 *
 * Depending on the disk configuration the backend may answer with an absolute
 * URL (`https://api.example.com/storage/...`) or a root-relative one
 * (`/storage/...`). The relative form is correct once the SPA and API share an
 * origin, but in development the SPA is on Vite and the file lives on Laravel,
 * so it is prefixed with the configured API origin. Already-absolute and data
 * URLs are left untouched.
 */
export function resolveMediaUrl(url: string | null | undefined): string | null {
  const value = url?.trim()

  if (!value) {
    return null
  }

  if (ABSOLUTE_PATTERN.test(value) || value.startsWith('data:') || value.startsWith('blob:')) {
    return value
  }

  if (value.startsWith('/')) {
    return apiOrigin ? `${apiOrigin}${value}` : value
  }

  return apiOrigin ? `${apiOrigin}/${value}` : `/${value}`
}
