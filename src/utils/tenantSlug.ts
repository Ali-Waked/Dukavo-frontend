/**
 * Tenant slug conventions shared by the editor and its tests.
 *
 * The server remains the authority: this module only keeps the browser's
 * generated candidate and inline validation in step with the Laravel `Str::slug`
 * convention used by `TenantService`.
 */

export const TENANT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const TENANT_SLUG_MAX_LENGTH = 120
export const TENANT_SLUG_FALLBACK = 'tenant'

/** Mirror the application's lowercase, hyphen-separated slug convention. */
export function normaliseTenantSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, TENANT_SLUG_MAX_LENGTH)
    .replace(/-+$/g, '')
}

export type TenantSlugIssue = 'empty' | 'invalid' | 'too_long' | null

export function tenantSlugIssue(value: string): TenantSlugIssue {
  const slug = value.trim()

  if (slug === '') {
    return 'empty'
  }

  if (slug.length > TENANT_SLUG_MAX_LENGTH) {
    return 'too_long'
  }

  return TENANT_SLUG_PATTERN.test(slug) ? null : 'invalid'
}

/** `ali-fashion`, `ali-fashion-2`, `ali-fashion-3`… */
export function tenantSlugCandidates(base: string, limit = 50): string[] {
  const normalised = normaliseTenantSlug(base) || TENANT_SLUG_FALLBACK

  return Array.from({ length: limit }, (_, index) =>
    index === 0 ? normalised : `${normalised}-${index + 1}`,
  )
}

/** Pick the first candidate missing from a set of already-taken slugs. */
export function firstAvailableTenantSlug(base: string, taken: ReadonlySet<string>): string | null {
  return tenantSlugCandidates(base).find((slug) => !taken.has(slug)) ?? null
}
