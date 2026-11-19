import { ref } from 'vue'

/**
 * Session-scoped registration draft.
 *
 * A refresh during the wizard must not throw away four steps of typing, but the
 * password is deliberately never written to storage — not even sessionStorage.
 * The draft is also discarded as soon as the workspace is created, so a second
 * registration starts from a clean form.
 *
 * This is presentation state only. The server still owns the idempotency key,
 * the plan catalogue and the registration contract; nothing here is submitted.
 */

const STORAGE_KEY = 'dukavo.registration.draft'

export interface RegistrationDraft {
  step: number
  name: string
  email: string
  phone: string
  business_name: string
  store_name: string
  country: string
  locale: string
  plan_slug: string
  terms: boolean
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function read(): RegistrationDraft | null {
  if (typeof sessionStorage === 'undefined') return null

  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null

    const value = parsed as Record<string, unknown>
    const step = typeof value.step === 'number' ? Math.min(4, Math.max(1, value.step)) : 1

    return {
      step,
      name: text(value.name),
      email: text(value.email),
      phone: text(value.phone),
      business_name: text(value.business_name),
      store_name: text(value.store_name),
      country: text(value.country),
      locale: text(value.locale),
      plan_slug: text(value.plan_slug),
      terms: value.terms === true,
    }
  } catch {
    // A corrupt or blocked store must never stop registration.
    return null
  }
}

export function useRegistrationDraft() {
  const draft = ref<RegistrationDraft | null>(read())

  function save(next: RegistrationDraft): void {
    draft.value = next
    if (typeof sessionStorage === 'undefined') return

    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Private browsing and full storage are not registration errors.
    }
  }

  function clear(): void {
    draft.value = null
    if (typeof sessionStorage === 'undefined') return

    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      // Nothing to do: the in-memory draft is already gone.
    }
  }

  return { draft, save, clear }
}
