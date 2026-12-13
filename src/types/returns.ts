/**
 * Returns and exchanges.
 *
 * The backend owns every amount and every eligibility decision. These types
 * mirror the payloads it returns so a screen can explain a case without
 * recomputing money or policy in the browser.
 */

export type ReturnStatus =
  | 'requested'
  | 'under_review'
  | 'approved'
  | 'awaiting_shipment'
  | 'received'
  | 'inspected'
  | 'refund_pending'
  | 'completed'
  | 'rejected'
  | 'cancelled'

export type ReturnResolution = 'refund' | 'exchange'

export type ReturnReason =
  | 'wrong_item'
  | 'damaged'
  | 'defective'
  | 'not_as_described'
  | 'changed_mind'
  | 'other'

export type ReturnItemCondition = 'unopened' | 'opened' | 'used' | 'damaged' | 'defective'

export type ReturnInventoryOutcome = 'restock' | 'damaged' | 'quarantined' | 'not_eligible'

export type ReturnShippingResponsibility = 'customer' | 'merchant'

export interface ReturnItem {
  id: number
  order_item_id: number
  name?: string | null
  sku?: string | null
  quantity: number
  unit_price: number
  refund_amount: number
  condition?: ReturnItemCondition | null
  condition_label?: string | null
  inventory_outcome?: ReturnInventoryOutcome | null
  inventory_outcome_label?: string | null
  inspected_quantity?: number | null
  replacement?: {
    product_variant_id: number
    product_id: number | null
    name?: string | null
    sku?: string | null
    quantity: number
    unit_price?: number | null
  } | null
  note?: string | null
}

export interface ReturnStatusHistoryEntry {
  id: number
  from_status?: ReturnStatus | null
  from_status_label?: string | null
  to_status: ReturnStatus
  to_status_label: string
  note?: string | null
  user?: { id: number; name: string } | null
  created_at?: string | null
}

export interface ReturnRefund {
  id: number
  payment_id: number
  order_id: number
  status: 'pending' | 'succeeded' | 'failed'
  status_label: string
  amount: number
  currency: string
  reason?: string | null
  provider_refund_id?: string | null
  failure_reason?: string | null
  processed_at?: string | null
  created_at?: string | null
}

export interface ReturnRequest {
  id: number
  reference: string
  order_id: number
  order_number?: string | null
  store_id: number
  store?: { id: number; name: string } | null
  customer_id?: number | null
  customer?: {
    id: number
    name: string
    email?: string | null
    phone?: string | null
  } | null
  status: ReturnStatus
  status_label: string
  is_final: boolean
  resolution: ReturnResolution
  resolution_label: string
  reason: ReturnReason
  reason_label: string
  description?: string | null
  attachments: string[]
  currency: string
  refund_amount?: number | null
  refunded_total: number
  remaining_refundable: number
  price_difference: number
  shipping_responsibility: ReturnShippingResponsibility
  shipping_responsibility_label: string
  rejection_reason?: string | null
  internal_note?: string | null
  allowed_transitions: Array<{ status: ReturnStatus; label: string }>
  can_inspect: boolean
  can_refund: boolean
  items?: ReturnItem[]
  status_history?: ReturnStatusHistoryEntry[]
  refunds?: ReturnRefund[]
  replacement_order?: { id: number; order_number: string; status: string } | null
  requested_at?: string | null
  reviewed_at?: string | null
  decided_at?: string | null
  received_at?: string | null
  inspected_at?: string | null
  completed_at?: string | null
  cancelled_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ReturnListParams {
  page?: number
  per_page?: number
  status?: ReturnStatus | ''
  resolution?: ReturnResolution | ''
  store_id?: number
  order_id?: number
  search?: string
}

export interface ReturnTransitions {
  current: ReturnStatus
  allowed: Array<{ status: ReturnStatus; label: string }>
  can_inspect: boolean
  can_refund: boolean
}

export interface ReturnEligibilityLine {
  order_item_id: number
  name: string
  sku?: string | null
  quantity: number
  returnable_quantity: number
  unit_price: number
  line_total: number
  eligible: boolean
  reason?: string | null
}

export interface ReturnEligibility {
  eligible: boolean
  reason?: string | null
  window_days: number
  window_ends_at?: string | null
  shipping_responsibility: ReturnShippingResponsibility
  requires_approval: boolean
  allow_exchanges: boolean
  returnable_items: ReturnEligibilityLine[]
}

export interface ReturnItemPayload {
  order_item_id: number
  quantity: number
  replacement_variant_id?: number | null
  replacement_quantity?: number | null
  note?: string | null
}

export interface CreateReturnPayload {
  resolution: ReturnResolution
  reason: ReturnReason
  description?: string | null
  attachments?: string[]
  idempotency_key?: string | null
  items: ReturnItemPayload[]
}

export interface TransitionReturnPayload {
  status: ReturnStatus
  note?: string | null
  rejection_reason?: string | null
  waive_refund?: boolean
}

export interface InspectReturnPayload {
  note?: string | null
  items: Array<{
    id: number
    condition: ReturnItemCondition
    inventory_outcome: ReturnInventoryOutcome
    quantity?: number
    note?: string | null
  }>
}

export interface RefundReturnPayload {
  amount?: number | null
  payment_id?: number | null
  reason?: string | null
  idempotency_key?: string | null
}

export interface ReturnPolicySettings {
  enabled: boolean
  window_days: number
  require_approval: boolean
  allow_exchanges: boolean
  shipping_responsibility: ReturnShippingResponsibility
  excluded_category_ids: number[]
  restock_conditions: ReturnItemCondition[]
  returnable_order_statuses: string[]
}

export interface ReturnPolicyResponse {
  store_id: number
  settings: ReturnPolicySettings
  max_window_days: number
  allowed_reasons: ReturnReason[]
  allowed_restock_conditions: ReturnItemCondition[]
  installation_allows_exchanges: boolean
}

/** PATCH returns only the resolved settings, not the whole boundary block. */
export interface ReturnPolicyUpdateResponse {
  store_id: number
  settings: ReturnPolicySettings
}
