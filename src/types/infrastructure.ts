/**
 * Platform Owner infrastructure integrations.
 *
 * The server owns the catalogue: which adapters exist, which fields they need
 * and which of those fields are secrets. A resource never carries a secret
 * value — only whether one is configured and an optional hint. Keeping those
 * rules in the type itself makes it much harder for a component to accidentally
 * ask for, or persist, a credential.
 */

export type InfrastructureKind = 'email' | 'storage'

export interface InfrastructurePermissions {
  view: boolean
  update: boolean
  secrets: boolean
  test: boolean
}

export interface InfrastructureNamedOption {
  value: string
  label: string
  label_ar: string
}

/**
 * One field the server says an adapter accepts.
 *
 * Older catalogue endpoints vary in how they spell a few attributes, so the
 * normaliser in `platformInfrastructure.ts` accepts the aliases documented here
 * and hands components one stable shape.
 */
export interface InfrastructureFieldDescriptor {
  key: string
  label: string
  label_ar?: string
  secret: boolean
  required: boolean
  type: string
  help: string
  hint?: string
  placeholder?: string
}

export interface InfrastructureCatalogEntry {
  driver: string
  label: string
  label_ar: string
  credentials: InfrastructureFieldDescriptor[]
  settings: InfrastructureFieldDescriptor[]
  capabilities: Record<string, unknown>
}

export interface InfrastructureCatalogue {
  email: InfrastructureCatalogEntry[]
  storage: InfrastructureCatalogEntry[]
}

export interface InfrastructureCatalogueResponse {
  catalog: InfrastructureCatalogue
  purposes: InfrastructureNamedOption[]
  categories: InfrastructureNamedOption[]
  permissions: InfrastructurePermissions
  counts: {
    email_providers: number
    storage_providers: number
  }
}

export interface InfrastructureSecretState {
  configured: boolean
  hint: string | null
}

export interface InfrastructureHealthState {
  state: string
  label: string
  tone: string
  summary: string | null
  checked_at: string | null
  last_success_at?: string | null
  failure_count?: number
}

export interface EmailProviderResource {
  id: number | string
  name: string
  driver: string
  driver_label: string
  enabled: boolean
  is_default: boolean
  purposes: string[]
  settings: Record<string, unknown>
  configured: boolean
  secrets: Record<string, InfrastructureSecretState>
  health: InfrastructureHealthState
  created_at: string | null
  updated_at: string | null
}

export interface StorageProviderResource {
  id: number | string
  name: string
  driver: string
  driver_label: string
  enabled: boolean
  is_default: boolean
  categories: string[]
  settings: Record<string, unknown>
  configured: boolean
  secrets: Record<string, InfrastructureSecretState>
  health: InfrastructureHealthState
  created_at: string | null
  updated_at: string | null
}

export type InfrastructureProvider = EmailProviderResource | StorageProviderResource

export interface InfrastructureTestResult {
  state: string
  label: string
  tone: string
  summary: string | null
  metadata: Record<string, unknown> | null
  checked_at: string | null
}

export interface InfrastructureMutationResponse<T> {
  message: string
  provider: T
}

export interface InfrastructureHealthResponse {
  integrations: Array<{
    key: string
    label: string
    label_ar?: string
    state: string
    state_label?: string
    tone: string
    summary: string | null
    metadata: Record<string, unknown> | null
    checked_at: string | null
  }>
  email_providers: EmailProviderResource[]
  storage_providers: StorageProviderResource[]
  summary: {
    email: { connected: number; total: number }
    storage: { connected: number; total: number }
  }
}

export interface InfrastructureHistoryEntry {
  id: number | string
  type: string
  provider_id: number | string | null
  provider_name: string | null
  action: string
  actor: string | null
  summary: string | null
  metadata: Record<string, unknown> | null
  created_at: string | null
}

export interface InfrastructureHistoryResponse {
  changes: InfrastructureHistoryEntry[]
  audit: Array<Record<string, unknown>>
}

/** Values typed by the browser. Everything crosses the wire as a string. */
export type InfrastructureConfigValues = Record<string, string>

export interface InfrastructureProviderPayload {
  name: string
  driver: string
  enabled: boolean
  is_default: boolean
  purposes?: string[]
  categories?: string[]
  config: InfrastructureConfigValues
}

export type EmailProviderPayload = InfrastructureProviderPayload & { purposes?: string[] }
export type StorageProviderPayload = InfrastructureProviderPayload & { categories?: string[] }
