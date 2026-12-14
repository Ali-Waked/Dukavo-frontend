/**
 * Financial management shapes.
 *
 * Every amount is returned by the server in the store or settlement currency.
 * The browser formats, it never recomputes a total: reconciliation state and
 * profit are server decisions, not presentation.
 */

export type ExpenseStatus = 'pending' | 'approved' | 'rejected'
export type ExpenseCategoryKind = 'operating' | 'shipping' | 'marketing' | 'other'
export type PaymentFeeSource = 'estimated' | 'confirmed'
export type SettlementStatus = 'pending' | 'settled' | 'failed'
export type SettlementLineType = 'payment' | 'refund' | 'adjustment' | 'fee'
export type ReconciliationStatus = 'pending' | 'matched' | 'discrepancy'
export type PayoutStatus = 'pending' | 'paid' | 'failed'

export interface ExpenseCategory {
  id: number
  store_id: number
  name: string
  kind: ExpenseCategoryKind
  kind_label: string
  is_active: boolean
  created_at?: string | null
}

export interface Expense {
  id: number
  store_id: number
  store?: string | null
  expense_category_id: number | null
  category?: { id: number; name: string; kind: ExpenseCategoryKind } | null
  status: ExpenseStatus
  status_label: string
  amount: number
  currency: string
  spent_at: string
  description: string
  reference?: string | null
  receipt_url?: string | null
  notes?: string | null
  recorded_by?: { id: number; name: string } | null
  approved_by?: { id: number; name: string } | null
  approved_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface ExpenseListParams {
  page?: number
  per_page?: number
  status?: ExpenseStatus
  expense_category_id?: number
  from?: string
  until?: string
  search?: string
}

export interface ExpensePayload {
  expense_category_id?: number | null
  amount: number
  spent_at: string
  description: string
  reference?: string | null
  receipt_url?: string | null
  notes?: string | null
}

export interface ExpenseCategoryPayload {
  name: string
  kind: ExpenseCategoryKind
  is_active?: boolean
}

export interface FinanceSettings {
  expenses_require_approval: boolean
}

export interface FinanceSettingsResponse {
  store_id: number
  settings: FinanceSettings
  defaults?: FinanceSettings
}

export interface PaymentFee {
  id: number
  payment_id: number
  order_id: number
  order_number?: string | null
  provider?: string | null
  source: PaymentFeeSource
  source_label: string
  gross_amount: number
  fee_amount: number
  other_cost_amount: number
  net_amount: number
  currency: string
  provider_reference?: string | null
  note?: string | null
  confirmed_at?: string | null
  created_at?: string | null
}

export interface PaymentFeePayload {
  source: PaymentFeeSource
  gross_amount?: number | null
  fee_amount?: number | null
  other_cost_amount?: number | null
  provider_reference?: string | null
  note?: string | null
}

export interface SettlementLine {
  id: number
  settlement_id: number
  type: SettlementLineType
  type_label: string
  payment_id?: number | null
  order_number?: string | null
  payment_refund_id?: number | null
  reconciliation_status: ReconciliationStatus
  reconciliation_status_label: string
  expected_amount: number
  settled_amount: number | null
  fee_amount: number | null
  currency: string
  difference: number | null
  note?: string | null
  created_at?: string | null
}

export interface Settlement {
  id: number
  store_id: number
  provider?: { id: number; name: string } | null
  provider_settlement_id?: string | null
  status: SettlementStatus
  status_label: string
  gross_amount: number
  fee_amount: number
  net_amount: number
  currency: string
  settled_at?: string | null
  bank_reference?: string | null
  notes?: string | null
  lines?: SettlementLine[]
  line_totals: {
    count: number
    matched: number
    pending: number
    discrepancy: number
    settled_amount: number
    expected_net_amount: number
  }
  created_at?: string | null
  updated_at?: string | null
}

export interface SettlementListParams {
  page?: number
  per_page?: number
  status?: SettlementStatus
  provider_id?: number
  from?: string
  until?: string
}

export interface SettlementPayload {
  provider_id?: number | null
  provider_settlement_id?: string | null
  gross_amount: number
  fee_amount?: number | null
  currency: string
  bank_reference?: string | null
  notes?: string | null
}

export interface SettlementLinePayload {
  type: SettlementLineType
  payment_id?: number | null
  payment_refund_id?: number | null
  expected_amount?: number | null
  settled_amount?: number | null
  note?: string | null
}

export interface Payout {
  id: number
  store_id: number
  settlement_id?: number | null
  provider?: { id: number; name: string } | null
  provider_payout_id?: string | null
  status: PayoutStatus
  status_label: string
  amount: number
  currency: string
  requested_at?: string | null
  paid_at?: string | null
  bank_reference?: string | null
  failure_reason?: string | null
  notes?: string | null
  created_at?: string | null
}

export interface PayoutListParams {
  page?: number
  per_page?: number
  status?: PayoutStatus
  settlement_id?: number
  from?: string
  until?: string
}

export interface PayoutPayload {
  settlement_id?: number | null
  provider_id?: number | null
  provider_payout_id?: string | null
  amount: number
  currency: string
  bank_reference?: string | null
  notes?: string | null
}

export interface FinanceSummaryParams {
  currency: string
  from: string
  until: string
}

export interface FinanceSummary {
  currency: string
  range: { from: string; until: string; timezone: string }
  payments: { captured_total: number; captured_count: number }
  refunds: { total: number; count: number }
  fees: {
    confirmed_total: number
    confirmed_count: number
    estimated_total: number
    estimated_count: number
  }
  expenses: {
    approved_total: number
    approved_count: number
    pending_total: number
    pending_count: number
    by_kind: Array<{ kind: ExpenseCategoryKind; total: number }>
  }
  settlements: {
    pending_total: number
    settled_total: number
    failed_total: number
    count: number
  }
  payouts: {
    pending_total: number
    paid_total: number
    failed_total: number
    count: number
  }
  provider_net: number
  bank_received: number
}
