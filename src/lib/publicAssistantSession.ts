/**
 * The browser-side index of anonymous assistant threads.
 *
 * A public thread is owned by its opaque token, not by its id. Keeping the
 * id → token map in `sessionStorage` lets a visitor return to recent threads
 * during the same tab session without turning the token into a durable cookie
 * or putting it in a URL. The server still owns retention and will reject a
 * stale or foreign thread with a 404.
 */

const THREADS_KEY = 'dukavo.public_assistant.threads'
const ACTIVE_KEY = 'dukavo.public_assistant.active_thread'
const MAX_THREADS = 5

export interface PublicAssistantThreadSession {
  id: string
  token: string
}

function storage(): Storage | null {
  return typeof sessionStorage === 'undefined' ? null : sessionStorage
}

function isThreadId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f-]{36}$/i.test(value)
}

function isToken(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 32
}

/** Recent threads in insertion order, oldest first. */
export function readPublicAssistantThreadSessions(): PublicAssistantThreadSession[] {
  const raw = storage()?.getItem(THREADS_KEY)
  if (!raw) {
    return []
  }

  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return []
    }

    return Object.entries(parsed as Record<string, unknown>)
      .filter(([id, token]) => isThreadId(id) && isToken(token))
      .map(([id, token]) => ({ id, token: token as string }))
  } catch {
    return []
  }
}

export function rememberPublicAssistantThread(id: string, token: string): void {
  const store = storage()
  if (!store || !isThreadId(id) || !isToken(token)) {
    return
  }

  const next = readPublicAssistantThreadSessions().filter((thread) => thread.id !== id)
  next.push({ id, token })

  while (next.length > MAX_THREADS) {
    next.shift()
  }

  const map: Record<string, string> = {}
  for (const thread of next) {
    map[thread.id] = thread.token
  }

  store.setItem(THREADS_KEY, JSON.stringify(map))
}

export function forgetPublicAssistantThread(id: string): void {
  const store = storage()
  if (!store) {
    return
  }

  const map: Record<string, string> = {}
  for (const thread of readPublicAssistantThreadSessions()) {
    if (thread.id !== id) {
      map[thread.id] = thread.token
    }
  }

  store.setItem(THREADS_KEY, JSON.stringify(map))

  if (readActivePublicAssistantThread() === id) {
    rememberActivePublicAssistantThread(null)
  }
}

export function tokenForPublicAssistantThread(id: string): string | null {
  return readPublicAssistantThreadSessions().find((thread) => thread.id === id)?.token ?? null
}

export function readActivePublicAssistantThread(): string | null {
  const id = storage()?.getItem(ACTIVE_KEY)

  return id && isThreadId(id) ? id : null
}

export function rememberActivePublicAssistantThread(id: string | null): void {
  const store = storage()
  if (!store) {
    return
  }

  if (id !== null && !isThreadId(id)) {
    return
  }

  if (id === null) {
    store.removeItem(ACTIVE_KEY)
  } else {
    store.setItem(ACTIVE_KEY, id)
  }
}
