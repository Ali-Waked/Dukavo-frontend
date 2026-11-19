/**
 * Dashboard aggregates.
 *
 * Every figure here is computed in SQL on the server. The frontend formats and
 * renders them — it never derives, rounds into existence, or compares them on
 * its own behalf, because it has no way to know what the backend counts.
 */

export interface DashboardComparison {
  delta: number | null
  direction: 'up' | 'down' | 'flat'
  available: boolean
}

export interface DashboardSummary {
  revenue_today: number
  orders_today: number
  average_order_value: number
  revenue_month: number
  orders_month: number
  open_conversations: number
  low_stock_items: number
  active_customers: number
  awaiting_fulfilment: number
  out_of_stock_items?: number
  orders_pending?: number
  orders_processing?: number
  comparison?: {
    revenue_today?: DashboardComparison
    orders_today?: DashboardComparison
    revenue_month?: DashboardComparison
    orders_month?: DashboardComparison
  }
  definitions?: {
    paid_revenue?: string
  }
  generated_at?: string
}

export interface RevenuePoint {
  date: string
  total: number
  orders: number
  average_order_value?: number
}

export interface TopProduct {
  product_id: number
  product_slug: string | null
  name: string
  sku: string | null
  image_path?: string | null
  units: number
  revenue: number
}

export interface DeadStockItem {
  id: number
  name: string
  sku: string | null
  stock: number
  product_slug?: string | null
  image_path?: string | null
}

export interface SlowMovingItem {
  id: number
  product_slug: string | null
  name: string
  sku: string | null
  image_path?: string | null
  stock: number
  last_sold_at: string | null
  days_without_sales: number | null
  never_sold: boolean
}

export interface DashboardActionItem {
  type:
    | 'orders_pending'
    | 'orders_preparing'
    | 'open_conversations'
    | 'out_of_stock'
    | 'low_stock'
    | string
  severity: 'critical' | 'warning' | 'info' | string
  count: number
  to: { name: string; query?: Record<string, string | number | undefined>; params?: Record<string, string | number> }
}

export interface DashboardRecentOrder {
  id: number
  order_number: string
  customer_name: string | null
  grand_total: number
  currency: string
  status: string
  status_label?: string
  payment_status: string
  payment_status_label?: string
  created_at: string | null
}

export interface DashboardContext {
  tenant: string
  currency: string
  timezone: string
}

/** `GET /dashboard` — command-center payload (additive). */
export interface DashboardOverview {
  context: DashboardContext
  summary: DashboardSummary
  revenue?: RevenuePoint[]
  top_products?: TopProduct[]
  top_products_revenue?: TopProduct[]
  dead_stock?: DeadStockItem[]
  slow_moving?: SlowMovingItem[]
  action_center?: DashboardActionItem[]
  order_status_counts?: Record<string, number>
  recent_orders?: DashboardRecentOrder[]
  generated_at?: string
}
