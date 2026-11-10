/**
 * Payment contracts.
 *
 * Merchant responses never contain credentials, webhook secrets or raw
 * provider payloads. Platform responses are catalogue data only: they can
 * describe coverage and source ids, never a merchant connection.
 */

export type PaymentAttemptStatus =
  | 'pending'
  | 'requires_action'
  | 'processing'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'expired'

export type PaymentConnectionStatus = 'pending' | 'active' | 'disabled' | 'revoked'

export type PaymentProviderStatus = 'active' | 'pending' | 'inactive'

export type PaymentRefundStatus = 'pending' | 'succeeded' | 'failed'

export type PaymentTransactionStatus = 'pending' | 'succeeded' | 'failed'

export type PaymentTransactionType = 'charge' | 'refund' | 'status' | 'webhook'

export interface PaymentTransaction {
  id: number
  type: PaymentTransactionType
  status: PaymentTransactionStatus
  amount: number
  currency: string
  provider_transaction_id?: string | null
  provider_status?: string | null
  failure_reason?: string | null
  processed_at?: string | null
  created_at?: string | null
}

export interface PaymentRefund {
  id: number
  payment_id: number
  order_id: number
  status: PaymentRefundStatus
  status_label: string
  amount: number
  currency: string
  reason?: string | null
  provider_refund_id?: string | null
  failure_reason?: string | null
  processed_at?: string | null
  created_at?: string | null
}

export interface MerchantPayment {
  id: number
  order_id: number
  order_number?: string | null
  store_id: number
  attempt_number: number
  status: PaymentAttemptStatus
  status_label: string
  method_code?: string | null
  amount: number
  currency: string
  provider: {
    code?: string | null
    name?: string | null
  }
  reference?: string | null
  checkout_url?: string | null
  failure_reason?: string | null
  retry_allowed: boolean
  expires_at?: string | null
  paid_at?: string | null
  created_at?: string | null
  updated_at?: string | null
  transactions?: PaymentTransaction[]
  refunds?: PaymentRefund[]
}

export interface ProviderCoverage {
  id?: number
  country_code: string
  settlement_currency: string
  merchant_onboarding: boolean
  transaction_capable: boolean
  source_url?: string | null
  notes?: string | null
  verified_at?: string | null
  country_name?: string | null
  provider_id?: number
  provider_code?: string | null
  provider_name?: string | null
  matches_store_country?: boolean
}

export interface ProviderMethod {
  id?: number
  method_code: string
  method_name?: string | null
  country_code?: string | null
  source_id: string
  priority: number
  is_active?: boolean
  config?: Record<string, unknown> | null
}

export interface ConnectionProvider {
  code: string
  name: string
  docs_url?: string | null
  webhook_docs_url?: string | null
  notes?: string | null
  capabilities: string[]
  countries: ProviderCoverage[]
  methods: ProviderMethod[]
}

export interface PaymentConnection {
  id: number
  store_id: number
  provider: {
    code?: string | null
    name?: string | null
  }
  status: PaymentConnectionStatus
  status_label: string
  environment: 'sandbox' | 'live'
  merchant_reference?: string | null
  has_credentials: boolean
  has_webhook_secret: boolean
  last_verified_at?: string | null
  last_checked_at?: string | null
  last_error?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface PaymentConnectionsResponse {
  connections: PaymentConnection[]
  providers: ConnectionProvider[]
}

export interface PaymentConnectionPayload {
  provider_code: string
  environment: 'sandbox' | 'live'
  credentials: {
    secret_key: string
    public_key?: string | null
  }
  webhook_secret?: string | null
  merchant_reference?: string | null
}

/* ------------------------------------------------------------ platform */

export interface PlatformPaymentCountry {
  id: number
  code: string
  name: string
  name_ar: string
  currency: string
  is_active: boolean
  sort_order: number
  coverage: ProviderCoverage[]
}

export interface PlatformPaymentProvider {
  id: number
  code: string
  name: string
  status: PaymentProviderStatus
  status_label: string
  integration_enabled: boolean
  adapter?: string | null
  docs_url?: string | null
  webhook_docs_url?: string | null
  notes?: string | null
  last_verified_at?: string | null
  capabilities: string[]
  countries: ProviderCoverage[]
  methods: ProviderMethod[]
}

export interface PlatformPaymentMethod {
  id: number
  code: string
  name: string
  name_ar?: string | null
  description?: string | null
  description_ar?: string | null
  kind: string
  is_active: boolean
  sort_order: number
  provider_count: number
}

export interface PlatformPaymentProviderPayload {
  code: string
  name: string
  status: PaymentProviderStatus
  integration_enabled: boolean
  adapter?: string | null
  docs_url?: string | null
  webhook_docs_url?: string | null
  notes?: string | null
  capabilities: string[]
}

export interface PlatformPaymentProviderCountryPayload {
  country_code: string
  settlement_currency: string
  merchant_onboarding: boolean
  transaction_capable: boolean
  source_url?: string | null
  notes?: string | null
}

export interface PlatformPaymentProviderMethodPayload {
  method_code: string
  country_code?: string | null
  source_id: string
  priority: number
  is_active: boolean
  config?: Record<string, unknown> | null
}

export interface PaymentWebhookEvent {
  id: number
  provider: {
    code?: string | null
    name?: string | null
  }
  event_id: string
  event_type?: string | null
  status: string
  signature_valid: boolean
  payment_id?: number | null
  tenant_id?: number | null
  store_id?: number | null
  failure_reason?: string | null
  payload?: Record<string, unknown> | null
  processed_at?: string | null
  created_at?: string | null
}
