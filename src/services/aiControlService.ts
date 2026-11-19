import { api } from '@/lib/axiosClient'
import type {
  AiControlApprovals,
  AiControlStatus,
  AiControlUpdatePayload,
} from '@/types/ai'

/**
 * Merchant AI Control Center contract.
 *
 * Every call is store-scoped because the effective policy is per store. The
 * optional `tenant` scope addresses the workspace default that stores without
 * their own row inherit; it is still addressed through a real store so the
 * backend can resolve the tenant under its normal isolation rules.
 *
 * These endpoints only read and write configuration. The returned `status` is
 * the server's live evaluation — the client never decides what AI may do.
 */

export type AiControlScope = 'store' | 'tenant'

function base(storeId: number): string {
  return `/tenant/stores/${storeId}/ai-control`
}

function scopeParams(scope: AiControlScope): Record<string, string> {
  return scope === 'tenant' ? { scope: 'tenant' } : {}
}

export function fetchAiControl(
  storeId: number,
  scope: AiControlScope = 'store',
): Promise<AiControlStatus> {
  return api.get<AiControlStatus>(base(storeId), scopeParams(scope))
}

export function updateAiControl(
  storeId: number,
  payload: AiControlUpdatePayload,
  scope: AiControlScope = 'store',
): Promise<AiControlStatus> {
  return api.patch<AiControlStatus>(base(storeId), payload, { params: scopeParams(scope) })
}

/**
 * Read-only projection of the two existing approval queues. Approvals are
 * performed on their original endpoints, never through this service.
 */
export function fetchAiControlApprovals(storeId: number): Promise<AiControlApprovals> {
  return api.get<AiControlApprovals>(`${base(storeId)}/approvals`)
}
