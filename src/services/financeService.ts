import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  Expense,
  ExpenseCategory,
  ExpenseCategoryPayload,
  ExpenseListParams,
  ExpensePayload,
  FinanceSettingsResponse,
  FinanceSummary,
  FinanceSummaryParams,
  PaymentFee,
  PaymentFeePayload,
  Payout,
  PayoutListParams,
  PayoutPayload,
  Settlement,
  SettlementLine,
  SettlementLinePayload,
  SettlementListParams,
  SettlementPayload,
} from '@/types/finance'

/**
 * Financial management endpoints.
 *
 * Store-scoped collections live under `stores/{store}`; individual records are
 * resolved tenant-wide by their numeric id. Amounts and reconciliation state
 * are always the server's, so a screen never posts a computed total back.
 */

export function fetchFinanceSettings(storeId: number | string): Promise<FinanceSettingsResponse> {
  return api.get<FinanceSettingsResponse>(`/tenant/stores/${storeId}/finance-settings`)
}

export function updateFinanceSettings(
  storeId: number | string,
  payload: { expenses_require_approval: boolean },
): Promise<FinanceSettingsResponse> {
  return api.patch<FinanceSettingsResponse>(`/tenant/stores/${storeId}/finance-settings`, payload)
}

export function fetchExpenseCategories(storeId: number | string): Promise<ExpenseCategory[]> {
  return api.get<ExpenseCategory[]>(`/tenant/stores/${storeId}/expense-categories`)
}

export function createExpenseCategory(
  storeId: number | string,
  payload: ExpenseCategoryPayload,
): Promise<ExpenseCategory> {
  return api.post<ExpenseCategory>(`/tenant/stores/${storeId}/expense-categories`, payload)
}

export function updateExpenseCategory(
  id: number,
  payload: Partial<ExpenseCategoryPayload>,
): Promise<ExpenseCategory> {
  return api.patch<ExpenseCategory>(`/tenant/expense-categories/${id}`, payload)
}

export function deleteExpenseCategory(id: number): Promise<void> {
  return api.delete<void>(`/tenant/expense-categories/${id}`)
}

export function fetchExpenses(
  storeId: number | string,
  params: ExpenseListParams = {},
): Promise<Paginated<Expense>> {
  return api.list<Expense>(`/tenant/stores/${storeId}/expenses`, {
    ...(params as Record<string, unknown>),
  })
}

export function fetchExpense(id: number): Promise<Expense> {
  return api.get<Expense>(`/tenant/expenses/${id}`)
}

export function createExpense(storeId: number | string, payload: ExpensePayload): Promise<Expense> {
  return api.post<Expense>(`/tenant/stores/${storeId}/expenses`, payload)
}

export function updateExpense(id: number, payload: Partial<ExpensePayload>): Promise<Expense> {
  return api.patch<Expense>(`/tenant/expenses/${id}`, payload)
}

export function deleteExpense(id: number): Promise<void> {
  return api.delete<void>(`/tenant/expenses/${id}`)
}

export function approveExpense(id: number): Promise<Expense> {
  return api.post<Expense>(`/tenant/expenses/${id}/approve`, {})
}

export function rejectExpense(id: number): Promise<Expense> {
  return api.post<Expense>(`/tenant/expenses/${id}/reject`, {})
}

export function recordPaymentFee(
  storeId: number | string,
  paymentId: number,
  payload: PaymentFeePayload,
): Promise<PaymentFee> {
  return api.post<PaymentFee>(`/tenant/stores/${storeId}/payments/${paymentId}/fees`, payload)
}

export function fetchSettlements(
  storeId: number | string,
  params: SettlementListParams = {},
): Promise<Paginated<Settlement>> {
  return api.list<Settlement>(`/tenant/stores/${storeId}/settlements`, {
    ...(params as Record<string, unknown>),
  })
}

export function fetchSettlement(id: number): Promise<Settlement> {
  return api.get<Settlement>(`/tenant/settlements/${id}`)
}

export function createSettlement(
  storeId: number | string,
  payload: SettlementPayload,
): Promise<Settlement> {
  return api.post<Settlement>(`/tenant/stores/${storeId}/settlements`, payload)
}

export function updateSettlementStatus(
  id: number,
  payload: { status: string; bank_reference?: string | null; notes?: string | null },
): Promise<Settlement> {
  return api.post<Settlement>(`/tenant/settlements/${id}/status`, payload)
}

export function createSettlementLine(
  settlementId: number,
  payload: SettlementLinePayload,
): Promise<SettlementLine> {
  return api.post<SettlementLine>(`/tenant/settlements/${settlementId}/lines`, payload)
}

export function updateSettlementLine(
  settlementId: number,
  lineId: number,
  payload: Partial<SettlementLinePayload>,
): Promise<SettlementLine> {
  return api.patch<SettlementLine>(`/tenant/settlements/${settlementId}/lines/${lineId}`, payload)
}

export function deleteSettlementLine(settlementId: number, lineId: number): Promise<void> {
  return api.delete<void>(`/tenant/settlements/${settlementId}/lines/${lineId}`)
}

export function fetchPayouts(
  storeId: number | string,
  params: PayoutListParams = {},
): Promise<Paginated<Payout>> {
  return api.list<Payout>(`/tenant/stores/${storeId}/payouts`, {
    ...(params as Record<string, unknown>),
  })
}

export function createPayout(storeId: number | string, payload: PayoutPayload): Promise<Payout> {
  return api.post<Payout>(`/tenant/stores/${storeId}/payouts`, payload)
}

export function updatePayoutStatus(
  id: number,
  payload: { status: string; bank_reference?: string | null; failure_reason?: string | null; notes?: string | null },
): Promise<Payout> {
  return api.post<Payout>(`/tenant/payouts/${id}/status`, payload)
}

export function fetchFinanceSummary(
  storeId: number | string,
  params: FinanceSummaryParams,
): Promise<FinanceSummary> {
  return api.get<FinanceSummary>(`/tenant/stores/${storeId}/finance-summary`, {
    ...params,
  })
}
