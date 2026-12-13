import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  login as loginRequest,
  logout as logoutRequest,
  fetchSession,
  verifyTwoFactorChallenge,
  exchangeGoogleTicket,
  loginWithGoogleCredential,
} from '@/services/authService'
import { getTenantSlug, setAccessToken, setTenantSlug } from '@/lib/axiosClient'
import { resolveAuthDestination } from '@/lib/authDestination'
import { invalidateTenantCaches } from '@/lib/tenantContext'
import { applyProfileLocale } from '@/lib/localePreference'
import { applyDisplayPreferences } from '@/lib/displayPreferences'
import { setActiveCurrency, setPreferredCurrency } from '@/utils/currency'
import { useUiStore } from '@/stores/uiStore'
import type { LoginResponse, Session, TwoFactorChallenge } from '@/types/auth'

/**
 * The signed-in identity, and the boot flow that produces it.
 *
 * Ownership rules, kept deliberately strict:
 *  - This store owns the *session*, the client owns the *credential* it attaches.
 *    On refresh the store reads the saved token, hands it to the client, and
 *    re-fetches `me`; the two never disagree because only one persists a secret.
 *  - Permissions are the active tenant's set, refreshed on every tenant switch.
 *    `can()` answers UX questions only — the backend is the actual boundary.
 */

const TOKEN_KEY = 'dukavo.token'

/**
 * Sentinel used by the workspace switcher for "no workspace" — the platform
 * context. It is never sent to the server: entering platform mode clears the
 * tenant header entirely.
 */
export const PLATFORM_WORKSPACE = '__platform__'

/**
 * The tenant slug last switched into.
 *
 * The backend never infers a tenant for a user with several memberships (or a
 * platform operator) — those callers *must* send `X-Tenant` on every
 * tenant-scoped request. Persisting the choice is what keeps it alive across a
 * page refresh, where an in-memory value would be gone and every dashboard
 * request would be refused with "No tenant could be resolved".
 */
const TENANT_KEY = 'dukavo.tenant'

/**
 * Where the bearer token lives.
 *
 * "Keep me signed in" is a real distinction here, not a label: unchecked means
 * the token is written to `sessionStorage` and dies with the tab, checked means
 * it survives a browser restart. Both paths are read on bootstrap, so restoring
 * a session never depends on which one was chosen.
 */
function persistToken(token: string, remember: boolean): void {
  if (remember) {
    sessionStorage.removeItem(TOKEN_KEY)
    localStorage.setItem(TOKEN_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.setItem(TOKEN_KEY, token)
  }
}

function readToken(): string | null {
  return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
}

function forgetToken(): void {
  localStorage.removeItem(TOKEN_KEY)
  sessionStorage.removeItem(TOKEN_KEY)
}

function persistTenant(slug: string | null): void {
  if (slug) {
    localStorage.setItem(TENANT_KEY, slug)
  } else {
    localStorage.removeItem(TENANT_KEY)
  }
}

function readTenantSlug(): string | null {
  return localStorage.getItem(TENANT_KEY)
}

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const loading = ref(false)
  /** True once bootstrap or login has been attempted — the router waits for this. */
  const initialised = ref(false)

  /**
   * Incremented whenever the server confirms a new context. The dashboard page
   * is keyed by it, which makes Vue tear down and rebuild every tenant-bound
   * component without a browser reload.
   */
  const contextSerial = ref(0)

  const isAuthenticated = computed(() => session.value !== null)
  const isPlatformUser = computed(() => session.value?.user.is_platform_user ?? false)
  const user = computed(() => session.value?.user ?? null)
  const tenants = computed(() => session.value?.tenants ?? [])
  const activeTenant = computed(() => session.value?.active_tenant ?? null)
  const permissions = computed(() => new Set(session.value?.permissions ?? []))
  /** Plan-derived feature state for the active workspace, from `/me`. */
  const entitlements = computed(() => session.value?.entitlements ?? null)

  /**
   * Remount key for the dashboard shell. Changing workspace (or stepping out to
   * the platform console) always produces a new key, so no page keeps state —
   * or rendered records — from the context it was created in.
   */
  const contextKey = computed(() => `${activeTenant.value?.id ?? 'platform'}:${contextSerial.value}`)

  /**
   * True when a platform operator is *not* inside any workspace. This is the
   * context that renders Dukavo's own administration; a platform operator who
   * has explicitly opened a workspace sees that merchant's tools instead.
   */
  const isPlatformMode = computed(() => isPlatformUser.value && activeTenant.value === null)

  /** The one route the account should land on, used by guards and sign-in. */
  const homeDestination = computed(() => resolveAuthDestination(session.value))

  /**
   * True until the account confirms or dismisses its first-login preferences.
   *
   * This drives an invitation on the dashboard and the post-login hand-off; it
   * never gates a route. A skipped flow is marked complete server-side, so the
   * prompt cannot return.
   */
  const needsOnboarding = computed(
    () => session.value !== null && session.value.user.preferences_initialized_at == null,
  )

  const roles = computed(() => {
    const activeId = activeTenant.value?.id ?? null
    return session.value?.roles.find((entry) => entry.tenant_id === activeId)?.roles ?? []
  })

  function applySession(next: Session): void {
    session.value = next
    // Formatting follows the active workspace's store currency, so every
    // amount rendered after this point agrees with what the API will charge.
    setActiveCurrency(next.active_tenant?.currency)
    // The person's own display currency is a separate preference used by
    // personal and platform surfaces; it never feeds workspace formatting.
    setPreferredCurrency(next.user.preferred_currency)

    // Language ownership is subtler than "apply the profile value": a schema
    // default is not a choice, and a different account must not inherit the
    // previous account's language. `applyProfileLocale` resolves the saved
    // preference, the local choice and the device language in that order.
    applyProfileLocale(next.user)

    // A schema default is not a choice. Until the account has completed (or
    // skipped) onboarding, the browser's theme and formats stay in place; only
    // a saved preference is allowed to override them.
    if (next.user.preferences_initialized_at != null) {
      useUiStore().setTheme(next.user.theme ?? 'system')
      applyDisplayPreferences(next.user.date_format, next.user.time_format)
    }
  }

  async function fetchMe(): Promise<Session> {
    const next = await fetchSession()
    applySession(next)
    return next
  }

  /**
   * Re-read the session from the server and fold it back into the store.
   *
   * Used after an action that changes how the user is described (editing their
   * own name or avatar). `me` is the single source of truth for identity, so
   * refreshing through it keeps the topbar and every other consumer in step
   * rather than letting each patched copy drift.
   */
  async function refreshSession(): Promise<Session> {
    return fetchMe()
  }

  /**
   * Complete a password sign-in.
   *
   * Returns a challenge instead of a session when the account has a confirmed
   * second factor. The caller must then collect the code and call
   * {@link completeTwoFactor}; no credential exists until that succeeds.
   */
  async function login(
    email: string,
    password: string,
    remember = true,
  ): Promise<TwoFactorChallenge | null> {
    loading.value = true
    try {
      const result = await loginRequest({ email, password })

      if (result.two_factor_required && result.challenge_token) {
        return {
          two_factor_required: true,
          challenge_token: result.challenge_token,
          expires_at: result.expires_at ?? '',
          methods: result.methods ?? ['totp', 'recovery_code'],
        }
      }

      if (!result.token) {
        throw new Error('Sign-in succeeded without a token.')
      }

      await establishSession(result.token, remember)
      return null
    } finally {
      loading.value = false
      initialised.value = true
    }
  }

  /**
   * Finish Google sign-in after the server has validated the provider.
   *
   * Two entry points share this: the browser ticket exchange and a native ID
   * token. A second factor still wins — Google proves the identity, not the
   * factor — so a challenge is returned to the caller exactly like password
   * sign-in.
   */
  async function establishGoogleSession(
    request: () => Promise<LoginResponse>,
    remember = true,
  ): Promise<TwoFactorChallenge | null> {
    loading.value = true
    try {
      const result = await request()

      if (result.two_factor_required && result.challenge_token) {
        return {
          two_factor_required: true,
          challenge_token: result.challenge_token,
          expires_at: result.expires_at ?? '',
          methods: result.methods ?? ['totp', 'recovery_code'],
        }
      }

      if (!result.token) {
        throw new Error('Google sign-in succeeded without a token.')
      }

      await establishSession(result.token, remember)
      return null
    } finally {
      loading.value = false
      initialised.value = true
    }
  }

  /** Complete the browser Google flow from the one-time ticket. */
  function completeGoogleTicket(ticket: string, remember = true): Promise<TwoFactorChallenge | null> {
    return establishGoogleSession(() => exchangeGoogleTicket(ticket), remember)
  }

  /** Sign in with a Google ID token supplied by a native client. */
  function loginWithGoogle(credential: string, remember = true): Promise<TwoFactorChallenge | null> {
    return establishGoogleSession(() => loginWithGoogleCredential(credential), remember)
  }

  /** Exchange a pending challenge for the account's real session. */
  async function completeTwoFactor(
    challengeToken: string,
    options: { code?: string; recoveryCode?: string },
    remember = true,
  ): Promise<void> {
    loading.value = true
    try {
      const result = await verifyTwoFactorChallenge({
        challenge_token: challengeToken,
        ...(options.code ? { code: options.code } : {}),
        ...(options.recoveryCode ? { recovery_code: options.recoveryCode } : {}),
      })

      if (!result.token) {
        throw new Error('The challenge was accepted without a session token.')
      }

      await establishSession(result.token, remember)
    } finally {
      loading.value = false
      initialised.value = true
    }
  }

  /** Persist a token, boot `/me`, and choose the landing context. */
  async function establishSession(token: string, remember: boolean): Promise<void> {
    setAccessToken(token)
    persistToken(token, remember)

    // Re-attach a remembered workspace before booting: `me` reports the
    // active tenant from X-Tenant. A platform operator with no remembered
    // workspace stays in platform mode, which is the whole point of keeping
    // the two dashboards apart.
    setTenantSlug(readTenantSlug())

    const next = await fetchMe()

    if (next.user.is_platform_user) {
      // A platform operator starts at platform level on every fresh sign-in.
      // They may deliberately open a workspace afterwards; that choice is
      // preserved across refreshes, but it never changes where login lands.
      await enterPlatformMode()
    } else {
      // Always land inside an active tenant: the remembered choice when the
      // account still holds it, otherwise the first active membership.
      // Suspended workspaces are never selected — their status page is the
      // honest destination, not a dashboard whose requests would all fail.
      const active = next.tenants.filter((entry) => entry.status === 'active' && entry.is_active !== false)
      const pick =
        active.find((entry) => entry.slug === readTenantSlug()) ?? active[0]
      if (pick) {
        await switchTenant(pick.slug)
      }
    }
  }

  /**
   * Switch workspace through the backend, in one atomic step.
   *
   * The new `X-Tenant` is set on the client first because that is how the API
   * learns which workspace to validate; `/me` is the validation. A request that
   * resolves no tenant, or a different one, is a refusal — the old context is
   * restored rather than leaving the UI with a header it cannot explain.
   */
  async function switchTenant(slug: string): Promise<Session> {
    const previousSlug = getTenantSlug()
    setTenantSlug(slug)

    try {
      const next = await fetchSession()

      if (!next.active_tenant || next.active_tenant.slug !== slug) {
        throw new Error('This workspace is no longer available for your account.')
      }

      applySession(next)
      persistTenant(slug)
      contextSerial.value += 1
      invalidateTenantCaches()

      return next
    } catch (error) {
      setTenantSlug(previousSlug)
      // Requests from the abandoned attempt were aborted with the header change;
      // clear anything already written under it before the old page resumes.
      invalidateTenantCaches()
      // Rebuild the failed page under the restored context so half-loaded,
      // possibly cross-tenant state cannot linger on screen.
      contextSerial.value += 1
      throw error
    }
  }

  /**
   * Leave the active workspace and return to the platform context. Only a
   * platform operator has one to return to; any other caller would lose its
   * tenant and be refused by every scoped request.
   */
  async function enterPlatformMode(): Promise<Session> {
    const previousSlug = getTenantSlug()
    setTenantSlug(null)

    try {
      const next = await fetchSession()

      if (next.active_tenant !== null) {
        throw new Error('The workspace context could not be cleared.')
      }

      applySession(next)
      persistTenant(null)
      contextSerial.value += 1
      invalidateTenantCaches()

      return next
    } catch (error) {
      setTenantSlug(previousSlug)
      invalidateTenantCaches()
      contextSerial.value += 1
      throw error
    }
  }

  async function logout(): Promise<void> {
    try {
      await logoutRequest()
    } catch {
      // The session is gone client-side regardless; a failed remote logout is
      // not worth blocking the user on.
    } finally {
      clear()
    }
  }

  function clear(): void {
    setAccessToken(null)
    setTenantSlug(null)
    persistTenant(null)
    session.value = null
    setActiveCurrency(null)
    setPreferredCurrency(null)
    forgetToken()
  }

  /** Restore a session after a page refresh. Safe to call repeatedly. */
  async function bootstrap(): Promise<void> {
    if (initialised.value) {
      return
    }

    const saved = readToken()
    if (!saved) {
      initialised.value = true
      return
    }

    setAccessToken(saved)

    // Re-attach the remembered tenant *before* booting: `me` reports the
    // active tenant from X-Tenant, and every tenant-scoped call after it
    // needs the same header.
    const savedSlug = readTenantSlug()
    if (savedSlug) {
      setTenantSlug(savedSlug)
    }

    loading.value = true
    try {
      const next = await fetchMe()

      // The remembered slug no longer resolves (access revoked, tenant
      // suspended) or there never was one: fall back to the first *active*
      // membership. A platform operator has a deliberate platform context to
      // boot into instead, so it is left alone and starts on the platform
      // overview.
      if (!next.active_tenant && !next.user.is_platform_user) {
        const active = next.tenants.filter((entry) => entry.status === 'active' && entry.is_active !== false)
        const pick = active[0]
        if (pick) {
          await switchTenant(pick.slug)
        }
      }
    } catch {
      clear()
    } finally {
      loading.value = false
      initialised.value = true
    }
  }

  /**
   * True when the active context grants `permission`.
   *
   * This is exactly the set the backend enforces: platform operators answer
   * with their platform role's permissions (a super admin holds every slug, a
   * dukavo-admin only its deliberate subset), so the UI never offers an action
   * the API would refuse.
   */
  function can(permission: string): boolean {
    return permissions.value.has(permission)
  }

  /** True when any of the requested permissions is granted. */
  function anyOf(list: string[]): boolean {
    return list.some((permission) => can(permission))
  }

  /**
   * True when the active workspace's subscription grants `feature`.
   *
   * The state comes from `/me` with the tenant header, so it changes with the
   * workspace. A caller with no entitlement data never gets a plan-based denial
   * from the UI — the API remains the authority for what is actually enforced.
   */
  function canFeature(feature: string): boolean {
    if (!entitlements.value) {
      return true
    }

    const features = entitlements.value.features
    if (features.restricted.includes(feature)) {
      return false
    }
    if (features.granted.includes(feature)) {
      return true
    }

    const value = (entitlements.value.limits as Record<string, unknown>)[feature]
    if (typeof value === 'boolean') {
      return value
    }
    if (typeof value === 'number') {
      return value > 0
    }
    if (typeof value === 'string') {
      return value !== '' && value !== '0' && value.toLowerCase() !== 'false'
    }

    return false
  }

  return {
    session,
    loading,
    initialised,
    contextSerial,
    contextKey,
    entitlements,
    isAuthenticated,
    isPlatformUser,
    isPlatformMode,
    homeDestination,
    needsOnboarding,
    user,
    tenants,
    activeTenant,
    permissions,
    roles,
    login,
    completeGoogleTicket,
    loginWithGoogle,
    completeTwoFactor,
    logout,
    bootstrap,
    refreshSession,
    switchTenant,
    enterPlatformMode,
    clear,
    can,
    anyOf,
    canFeature,
  }
})