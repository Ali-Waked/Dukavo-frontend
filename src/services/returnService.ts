import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  CreateReturnPayload,
  InspectReturnPayload,
  RefundReturnPayload,
  ReturnEligibility,
  ReturnListParams,
  ReturnPolicyResponse,
  ReturnPolicySettings,
  ReturnPolicyUpdateResponse,
  ReturnRefund,
  ReturnRequest,
  ReturnTransitions,
  TransitionReturnPayload,
} from '@/types/returns'
import type { PaymentRefund } from '@/types/payments'

/**
 * Returns and exchanges.
 *
 * Mutations key on the case's numeric id, which is tenant-scoped by the server.
 * The order number is only a display value; a return is never resolved by it.
 */

export function fetchReturns(params: ReturnListParams = {}): Promise<Paginated<ReturnRequest>> {
  return api.list<ReturnRequest>('/tenant/returns', { ...(params as Record<string, unknown>) })
}

export function fetchReturn(id: number): Promise<ReturnRequest> {
  return api.get<ReturnRequest>(`/tenant/returns/${id}`)
}

export function fetchReturnTransitions(id: number): Promise<ReturnTransitions> {
  return api.get<ReturnTransitions>(`/tenant/returns/${id}/transitions`)
}

export function fetchReturnEligibility(orderId: number): Promise<ReturnEligibility> {
  return api.get<ReturnEligibility>(`/tenant/orders/${orderId}/return-eligibility`)
}

export function createReturn(
  orderId: number,
  payload: CreateReturnPayload,
  idempotencyKey?: string,
): Promise<ReturnRequest> {
  return api.post<ReturnRequest>(
    `/tenant/orders/${orderId}/returns`,
    payload,
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  )
}

export function transitionReturn(
  id: number,
  payload: TransitionReturnPayload,
): Promise<ReturnRequest> {
  return api.post<ReturnRequest>(`/tenant/returns/${id}/transition`, payload)
}

export function inspectReturn(id: number, payload: InspectReturnPayload): Promise<ReturnRequest> {
  return api.post<ReturnRequest>(`/tenant/returns/${id}/inspect`, payload)
}

export function refundReturn(
  id: number,
  payload: RefundReturnPayload,
  idempotencyKey?: string,
): Promise<PaymentRefund> {
  return api.post<PaymentRefund>(
    `/tenant/returns/${id}/refund`,
    payload,
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  )
}

export function fetchReturnPolicy(storeId: number | string): Promise<ReturnPolicyResponse> {
  return api.get<ReturnPolicyResponse>(`/tenant/stores/${storeId}/returns`)
}

export function updateReturnPolicy(
  storeId: number | string,
  payload: Partial<ReturnPolicySettings>,
): Promise<ReturnPolicyUpdateResponse> {
  return api.patch<ReturnPolicyUpdateResponse>(`/tenant/stores/${storeId}/returns`, payload)
}

export type { ReturnRefund, ReturnRequest }
