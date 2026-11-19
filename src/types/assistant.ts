/**
 * Assistant types.
 *
 * These mirror the `/tenant/assistant` and `/platform/assistant` endpoints.
 * The assistant is a conversational surface: a conversation belongs to the
 * signed-in person, messages are stored by the server, and memory is a
 * first-class, inspectable record — never an opaque model state.
 *
 * Nothing here is authoritative business data. A conversation may quote a
 * figure, but the figure is only trustworthy when the server resolved it and
 * returned it as structured data.
 */

export type AssistantScope = 'merchant' | 'platform'

export type AssistantAvailabilityState =
  | 'available'
  | 'disabled'
  | 'not_entitled'
  | 'not_configured'

export type AssistantConversationStatus = 'active' | 'archived'
export type AssistantMessageRole = 'user' | 'assistant'
export type AssistantMessageStatus = 'complete' | 'failed'
export type AssistantMemoryScope = 'user' | 'store' | 'tenant'
export type AssistantMemoryCategory =
  | 'preference'
  | 'business'
  | 'conversation'
  | 'temporary'
export type AssistantMemorySource = 'user' | 'assistant' | 'system'

export interface AssistantEntitlement {
  enabled: boolean
  capabilities: string[]
  limits: Record<string, number>
  model_tier: string
  enforced: boolean
  source: string
}

/**
 * The server's honest answer to "can this assistant serve a turn right now?".
 *
 * `reason` is our own vocabulary (`feature_disabled`, `no_provider`, …), never a
 * provider error body, so it is safe to translate and show.
 */
export interface AssistantStatus {
  context: AssistantScope
  available: boolean
  state: AssistantAvailabilityState | string
  transport: string
  reason?: string | null
  entitlement?: AssistantEntitlement
}

/**
 * The anonymous website assistant.
 *
 * Its status payload is deliberately closed: presentation copy plus availability,
 * with no provider, entitlement, tenant or user fields. The context is fixed by
 * the public route tier, so a guest cannot move a thread into a workspace.
 */
export interface PublicAssistantConfiguration {
  display_name: string
  description: string
  welcome_message: string
  icon: 'Bot' | 'Sparkles' | 'MessageCircle' | 'LifeBuoy' | string
  suggested_questions: Array<{ key: string; label: string }>
  supported_locales: string[]
  max_message_chars: number
  fallback_message: string
}

export interface PublicAssistantStatus {
  context: 'public'
  available: boolean
  state: AssistantAvailabilityState | string
  transport: string
  configuration: PublicAssistantConfiguration
}

export type PublicAssistantConversation = Omit<AssistantConversation, 'context'> & {
  context: 'public'
}

export interface PublicConversationDraft {
  title?: string
  locale?: 'en' | 'ar'
}

export interface AssistantCitation {
  type: string
  key: string
  title: string
  url: string
}

/** The thin context hint the shell may attach to one turn. */
export interface AssistantContextHint {
  module?: string
  route?: string
  record_type?: string
  record_id?: number
  locale?: 'en' | 'ar'
}

export interface AssistantMessage {
  id: string
  role: AssistantMessageRole
  status: AssistantMessageStatus
  body: string | null
  error_category: string | null
  citations: AssistantCitation[]
  meta: Record<string, unknown> | null
  created_at: string | null
  provider?: string | null
  model?: string | null
  input_tokens?: number
  output_tokens?: number
  correlation_id?: string | null
}

export interface AssistantConversation {
  id: string
  context: AssistantScope
  title: string | null
  locale: string
  /** The store a merchant thread is scoped to; `null` for tenant-wide threads. */
  store_id: number | null
  status: AssistantConversationStatus
  status_label: string
  message_count: number
  last_message_at: string | null
  retention_expires_at: string | null
  created_at: string | null
  updated_at: string | null
  /** Present on `show`; omitted from the list payload. */
  messages?: AssistantMessage[]
}

export interface AssistantTurnResult {
  user_message: AssistantMessage
  assistant_message: AssistantMessage
  tools: unknown[]
}

export interface AssistantMemory {
  id: string
  scope: AssistantMemoryScope
  scope_label: string
  /** Present on store-scoped memory; `null` for private and workspace memory. */
  store_id: number | null
  category: AssistantMemoryCategory
  category_label: string
  key: string | null
  value: string
  source: AssistantMemorySource
  source_label: string
  confidence: number
  pinned: boolean
  disabled: boolean
  expires_at: string | null
  last_used_at: string | null
  use_count: number
  created_at: string | null
  updated_at: string | null
}

export interface AssistantConversationFilters {
  status?: AssistantConversationStatus
  store_id?: number
  page?: number
  per_page?: number
}

export interface AssistantMemoryFilters {
  scope?: AssistantMemoryScope
  category?: AssistantMemoryCategory
  store_id?: number
  page?: number
  per_page?: number
}

export interface AssistantConversationDraft {
  title?: string
  locale?: 'en' | 'ar'
  store_id?: number
}

export interface AssistantMemoryDraft {
  scope: AssistantMemoryScope
  category: AssistantMemoryCategory
  key?: string
  value: string
  pinned?: boolean
  expires_at?: string | null
  store_id?: number
}

export interface AssistantMemoryUpdate {
  key?: string | null
  value?: string | null
  category?: AssistantMemoryCategory
  pinned?: boolean
  disabled?: boolean
  expires_at?: string | null
  store_id?: number
}
