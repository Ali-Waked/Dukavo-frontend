/**
 * Omnichannel integrations.
 *
 * A channel is a declared capability set (what the provider can do) and a
 * connection is a tenant's actual account on it. Credential *values* never
 * appear in these types: the API returns the field names and whether each one
 * is configured, never the secret.
 */

export type ChannelKey =
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'telegram'
  | 'tiktok'
  | 'email'
  | 'sms'
  | 'x'

export type ChannelAvailability =
  | 'available'
  | 'awaiting_configuration'
  | 'awaiting_provider_access'

export type ConnectionStatus = 'pending' | 'connected' | 'disconnected' | 'error'

export type ChannelHealth = 'unknown' | 'healthy' | 'degraded' | 'failing'

export interface ChannelCapabilities {
  text: boolean
  image: boolean
  document: boolean
  audio: boolean
  voice: boolean
  video: boolean
  template: boolean
  delivery_status: boolean
  read_status: boolean
  media_download: boolean
  typing: boolean
}

export interface CredentialField {
  key: string
  label: string
  secret: boolean
  required: boolean
  help: string
  /** Whether the server already holds a value. The value itself is never sent. */
  configured?: boolean
}

export interface ChannelConnection {
  id: number
  store_id: number | null
  channel: ChannelKey
  provider: string
  name: string
  display_name: string | null
  external_account_id: string | null
  status: ConnectionStatus
  status_label: string
  health: ChannelHealth
  health_label: string
  capabilities: ChannelCapabilities
  credential_fields: CredentialField[]
  availability: ChannelAvailability | null
  error_message: string | null
  webhook_url: string
  store?: { id: number; name: string } | null
  connected_at: string | null
  last_synced_at: string | null
  last_health_check_at: string | null
  created_at: string | null
}

export interface ChannelDefinition {
  key: ChannelKey
  name: string
  provider: string
  availability: ChannelAvailability
  capabilities: ChannelCapabilities
  credential_fields: CredentialField[]
  notes: string
  connections: ChannelConnection[]
  connected_count: number
}

export interface IntegrationPayload {
  channel?: ChannelKey
  name?: string
  store_id?: number | null
  credentials?: Record<string, string>
}

/** The declared shape of a channel, independent of any tenant. */
export interface PlatformChannelDefinition {
  key: ChannelKey
  name: string
  provider: string
  availability: ChannelAvailability
  capabilities: ChannelCapabilities
  credential_fields: CredentialField[]
  notes: string
  /** Whether the installation holds the platform-level app credentials. */
  platform_configured: boolean
}

/** A channel row on the platform health screen, with tenant counts. */
export interface PlatformChannelSummary extends PlatformChannelDefinition {
  connections: number
  connected: number
  failing: number
  unprocessed_events: number
}

export interface PlatformConnectionRow {
  id: number
  tenant_id: number
  tenant: string | null
  name: string
  external_account_id: string | null
  status: ConnectionStatus
  health: ChannelHealth
  error_message: string | null
  last_health_check_at: string | null
}

export interface PlatformWebhookEventRow {
  id: number
  tenant_id: number
  event_type: string
  failure: string | null
  created_at: string | null
}

export interface PlatformChannelDetail {
  channel: PlatformChannelDefinition
  connections: PlatformConnectionRow[]
  unprocessed_events: PlatformWebhookEventRow[]
}
