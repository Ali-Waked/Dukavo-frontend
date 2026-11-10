import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  MerchantPayment,
  PaymentConnection,
  PaymentConnectionPayload,
  PaymentConnectionsResponse,
  PaymentRefund,
} from '@/types/payments'

/**
 * Merchant payment connections, attempts and refunds.
 *
 * Credentials are write-only. Saving a connection asks the provider to verify
 * the key before the row becomes active; nothing here can read a secret back.
 */

const storeBase = (storeId: number | string) => `/tenant/stores/${storeId}`

export function fetchPaymentConnections(storeId: number | string): Promise<PaymentConnectionsResponse> {
  return api.get<PaymentConnectionsResponse>(`${storeBase(storeId)}/payment-connections`)
}

export function createPaymentConnection(
  storeId: number | string,
  payload: PaymentConnectionPayload,
): Promise<PaymentConnection> {
  return api.post<PaymentConnection>(`${storeBase(storeId)}/payment-connections`, payload)
}

export function updatePaymentConnection(
  storeId: number | string,
  accountId: number | string,
  payload: PaymentConnectionPayload,
): Promise<PaymentConnection> {
  return api.patch<PaymentConnection>(`${storeBase(storeId)}/payment-connections/${accountId}`, payload)
}

export function verifyPaymentConnection(
  storeId: number | string,
  accountId: number | string,
): Promise<PaymentConnection> {
  return api.post<PaymentConnection>(`${storeBase(storeId)}/payment-connections/${accountId}/verify`)
}

export function revokePaymentConnection(
  storeId: number | string,
  accountId: number | string,
): Promise<void> {
  return api.delete<void>(`${storeBase(storeId)}/payment-connections/${accountId}`)
}

export interface PaymentFilters {
  page?: number
  per_page?: number
  store_id?: number
  order_id?: number
  status?: string
}

export function fetchMerchantPayments(filters: PaymentFilters = {}): Promise<Paginated<MerchantPayment>> {
  return api.list<MerchantPayment>('/tenant/payments', {
    page: filters.page,
    per_page: filters.per_page,
    store_id: filters.store_id,
    order_id: filters.order_id,
    status: filters.status,
  })
}

export function fetchMerchantPayment(paymentId: number | string): Promise<MerchantPayment> {
  return api.get<MerchantPayment>(`/tenant/payments/${paymentId}`)
}

export function syncMerchantPayment(paymentId: number | string): Promise<MerchantPayment> {
  return api.post<MerchantPayment>(`/tenant/payments/${paymentId}/sync`)
}

export function refundMerchantPayment(
  paymentId: number | string,
  payload: { amount: string | number; reason?: string | null; idempotency_key?: string | null },
): Promise<PaymentRefund> {
  return api.post<PaymentRefund>(`/tenant/payments/${paymentId}/refunds`, payload)
}
