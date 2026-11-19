import type { AxiosRequestConfig } from 'axios'
import { ApiError, api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  AssistantContextHint,
  AssistantConversation,
  AssistantConversationDraft,
  AssistantConversationFilters,
  AssistantMemory,
  AssistantMemoryDraft,
  AssistantMemoryFilters,
  AssistantMemoryScope,
  AssistantMemoryUpdate,
  AssistantScope,
  AssistantStatus,
  AssistantTurnResult,
  PublicAssistantConversation,
  PublicAssistantStatus,
  PublicConversationDraft,
} from '@/types/assistant'

/**
 * The conversational assistant.
 *
 * The route tier decides ownership: a merchant thread is owned by the pair
 * (tenant, user), a platform thread by the operator alone, and a public thread
 * by the opaque token issued when it was created. The client never sends a
 * tenant id, a user id or a permission — the server derives all three.
 *
 * `context` is a hint, not an authority. The server revalidates the module
 * against a closed list, re-queries the record inside the conversation's
 * tenant and rechecks the actor's current module permission before it reaches
 * the prompt. A tampered hint is rejected, never trusted.
 */

const BASE: Record<AssistantScope, string> = {
  merchant: '/tenant/assistant',
  platform: '/platform/assistant',
}

function base(scope: AssistantScope): string {
  return BASE[scope]
}

/* ---------------------------------------------------------------- public */

const PUBLIC_BASE = '/public/assistant'
const GUEST_TOKEN_HEADER = 'X-Assistant-Token'
const GUEST_TOKEN_STORAGE_KEY = 'dukavo.public_assistant.token'
let activeGuestToken: string | null = null

/**
 * Select the token presented on the next guest request.
 *
 * The token is kept in memory for the tab and mirrored into `sessionStorage` so
 * a reload of a marketing page restores the same thread without making it
 * survive a browser restart. A conversation id alone is never enough to read a
 * thread; the header is attached here so no component can forget it.
 */
export function setPublicAssistantToken(token: string | null): void {
  activeGuestToken = token && token.length >= 32 ? token : null

  if (typeof sessionStorage === 'undefined') {
    return
  }

  if (activeGuestToken === null) {
    sessionStorage.removeItem(GUEST_TOKEN_STORAGE_KEY)
  } else {
    sessionStorage.setItem(GUEST_TOKEN_STORAGE_KEY, activeGuestToken)
  }
}

function guestTokenConfig(token?: string | null): AxiosRequestConfig {
  const stored = typeof sessionStorage === 'undefined'
    ? null
    : sessionStorage.getItem(GUEST_TOKEN_STORAGE_KEY)
  const value = token ?? activeGuestToken ?? stored

  return value && value.length >= 32
    ? { headers: { [GUEST_TOKEN_HEADER]: value } }
    : {}
}

export function fetchPublicAssistantStatus(): Promise<PublicAssistantStatus> {
  return api.get<PublicAssistantStatus>(`${PUBLIC_BASE}/status`)
}

export async function createPublicAssistantConversation(
  draft: PublicConversationDraft = {},
): Promise<{ conversation: PublicAssistantConversation; token: string }> {
  const { data, meta } = await api.postWithMeta<PublicAssistantConversation>(
    `${PUBLIC_BASE}/conversations`,
    draft,
  )
  const token = meta?.guest_token

  if (typeof token !== 'string' || token.length < 32) {
    throw new ApiError('The assistant did not issue a session token.', 502)
  }

  setPublicAssistantToken(token)

  return { conversation: data, token }
}

export function fetchPublicAssistantConversation(
  id: string,
  token?: string | null,
): Promise<PublicAssistantConversation> {
  return api.get<PublicAssistantConversation>(
    `${PUBLIC_BASE}/conversations/${id}`,
    undefined,
    guestTokenConfig(token),
  )
}

export function sendPublicAssistantMessage(
  id: string,
  message: string,
  token?: string | null,
): Promise<AssistantTurnResult> {
  return api.post<AssistantTurnResult>(
    `${PUBLIC_BASE}/conversations/${id}/messages`,
    { message },
    guestTokenConfig(token),
  )
}

export function deletePublicAssistantConversation(
  id: string,
  token?: string | null,
): Promise<void> {
  return api.delete<void>(`${PUBLIC_BASE}/conversations/${id}`, guestTokenConfig(token))
}

/* --------------------------------------------------------------- status */

export function fetchAssistantStatus(scope: AssistantScope): Promise<AssistantStatus> {
  return api.get<AssistantStatus>(`${base(scope)}/status`)
}

/* ---------------------------------------------------------- conversations */

export function fetchAssistantConversations(
  scope: AssistantScope,
  filters: AssistantConversationFilters = {},
): Promise<Paginated<AssistantConversation>> {
  return api.list<AssistantConversation>(`${base(scope)}/conversations`, { ...filters })
}

export function createAssistantConversation(
  scope: AssistantScope,
  draft: AssistantConversationDraft = {},
): Promise<AssistantConversation> {
  return api.post<AssistantConversation>(`${base(scope)}/conversations`, draft)
}

export function fetchAssistantConversation(
  scope: AssistantScope,
  id: string,
): Promise<AssistantConversation> {
  return api.get<AssistantConversation>(`${base(scope)}/conversations/${id}`)
}

export function updateAssistantConversation(
  scope: AssistantScope,
  id: string,
  attributes: { title?: string | null; status?: 'active' | 'archived' },
): Promise<AssistantConversation> {
  return api.patch<AssistantConversation>(`${base(scope)}/conversations/${id}`, attributes)
}

export function deleteAssistantConversation(
  scope: AssistantScope,
  id: string,
): Promise<void> {
  return api.delete<void>(`${base(scope)}/conversations/${id}`)
}

/**
 * Send one user turn and receive the stored pair.
 *
 * The answer is buffered in v1: the server returns both messages in one JSON
 * body. The UI shows a typing state for the duration rather than pretending to
 * stream tokens it does not receive.
 */
export function sendAssistantMessage(
  scope: AssistantScope,
  id: string,
  message: string,
  context?: AssistantContextHint,
): Promise<AssistantTurnResult> {
  return api.post<AssistantTurnResult>(`${base(scope)}/conversations/${id}/messages`, {
    message,
    ...(context && Object.keys(context).length > 0 ? { context } : {}),
  })
}

/* --------------------------------------------------------------- memory */

export function fetchAssistantMemories(
  scope: AssistantScope,
  filters: AssistantMemoryFilters = {},
): Promise<Paginated<AssistantMemory>> {
  return api.list<AssistantMemory>(`${base(scope)}/memories`, { ...filters })
}

export function createAssistantMemory(
  scope: AssistantScope,
  draft: AssistantMemoryDraft,
): Promise<AssistantMemory> {
  return api.post<AssistantMemory>(`${base(scope)}/memories`, draft)
}

export function updateAssistantMemory(
  scope: AssistantScope,
  id: string,
  attributes: AssistantMemoryUpdate,
  storeId?: number,
): Promise<AssistantMemory> {
  return api.patch<AssistantMemory>(`${base(scope)}/memories/${id}`, {
    ...attributes,
    ...(storeId ? { store_id: storeId } : {}),
  })
}

export function deleteAssistantMemory(
  scope: AssistantScope,
  id: string,
  storeId?: number,
): Promise<void> {
  return api.delete<void>(`${base(scope)}/memories/${id}`, {
    params: storeId ? { store_id: storeId } : undefined,
  })
}

/** Forgetting a whole scope is explicit: the scope is never optional. */
export function clearAssistantMemories(
  scope: AssistantScope,
  memoryScope: AssistantMemoryScope,
  storeId?: number,
): Promise<{ deleted: number }> {
  return api.delete<{ deleted: number }>(`${base(scope)}/memories`, {
    params: {
      scope: memoryScope,
      ...(storeId ? { store_id: storeId } : {}),
    },
  })
}
