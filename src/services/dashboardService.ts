import { api } from '@/lib/axiosClient'
import type {
  DashboardActionItem,
  DashboardOverview,
  DashboardSummary,
  DeadStockItem,
  RevenuePoint,
  SlowMovingItem,
  TopProduct,
} from '@/types/dashboard'

/**
 * Dashboard aggregates.
 *
 * Every figure is produced by the backend in SQL; these functions only fetch
 * and hand it over. Nothing here computes, compares or extrapolates — the UI
 * formats what it is given.
 */

export function fetchOverview(storeId?: number, days = 30): Promise<DashboardOverview> {
  return api.get<DashboardOverview>('/tenant/dashboard', { store_id: storeId, days })
}

export function fetchSummary(storeId?: number): Promise<DashboardSummary> {
  return api.get<DashboardSummary>('/tenant/dashboard/summary', { store_id: storeId })
}

/** Daily revenue, oldest first. The server pads empty days with zeroes so the
 *  chart axis stays honest about quiet periods. */
export function fetchRevenue(
  days = 30,
  storeId?: number,
  range?: { from?: string; to?: string },
): Promise<RevenuePoint[]> {
  return api.get<RevenuePoint[]>('/tenant/dashboard/revenue', {
    days,
    store_id: storeId,
    from: range?.from,
    to: range?.to,
  })
}

export function fetchTopProducts(
  limit = 5,
  storeId?: number,
  sort: 'units' | 'revenue' = 'units',
): Promise<TopProduct[]> {
  return api.get<TopProduct[]>('/tenant/dashboard/top-products', { limit, store_id: storeId, sort })
}

/** Stock that has never sold — the merchant's tie-up of working capital. */
export function fetchDeadStock(limit = 5): Promise<DeadStockItem[]> {
  return api.get<DeadStockItem[]>('/tenant/dashboard/dead-stock', { limit })
}

export function fetchSlowMoving(limit = 8, storeId?: number, days = 30): Promise<SlowMovingItem[]> {
  return api.get<SlowMovingItem[]>('/tenant/dashboard/slow-moving', { limit, store_id: storeId, days })
}

export function fetchActionCenter(storeId?: number): Promise<DashboardActionItem[]> {
  return api.get<DashboardActionItem[]>('/tenant/dashboard/action-center', { store_id: storeId })
}
