import type { CustomerStatus, OrderStatus, PaymentStatus } from './enums'

export interface CustomerAddress {
  id: number
  customer_id?: number
  label?: string | null
  line1?: string | null
  line2?: string | null
  city?: string | null
  region?: string | null
  postal_code?: string | null
  country?: string | null
  is_default?: boolean
}

export interface Customer {
  id: number
  store_id: number | null
  name: string
  email?: string | null
  phone?: string | null
  status: CustomerStatus
  locale?: string | null
  notes?: string | null
  orders_count?: number
  total_spent?: number
  last_order_at?: string | null
  addresses?: CustomerAddress[]
  created_at?: string | null
  updated_at?: string | null
}

export interface OrderItem {
  id: number
  product_id: number | null
  product_variant_id: number | null
  name: string
  sku?: string | null
  unit_price: number
  quantity: number
  discount_total: number
  tax_total: number
  line_total: number
}

export interface OrderStatusHistoryEntry {
  id?: number
  from_status?: string | null
  to_status?: string
  note?: string | null
  actor?: string | null
  created_at?: string | null
}

export interface OrderPaymentHistoryEntry {
  id?: number
  from_status?: PaymentStatus | null
  from_status_label?: string | null
  to_status?: PaymentStatus
  to_status_label?: string | null
  amount?: number | null
  method?: string | null
  reference?: string | null
  note?: string | null
  user?: { id: number; name: string } | null
  created_at?: string | null
}

export interface Order {
  id: number
  order_number: string
  store_id: number | null
  customer_id: number | null
  conversation_id?: number | null
  status: OrderStatus
  status_label: string
  payment_status: PaymentStatus
  payment_status_label: string
  payment_method?: string | null
  payment_method_label?: string | null
  subtotal: number
  discount_total: number
  tax_total: number
  shipping_total: number
  grand_total: number
  /** Money already recognised against the order. */
  amount_paid: number
  /** grand_total − amount_paid, never negative. */
  amount_due: number
  currency: string
  customer_name: string | null
  customer_phone: string | null
  customer_email?: string | null
  shipping_address?: Record<string, unknown> | null
  shipping_zone_id?: number | null
  shipping_carrier?: string | null
  tracking_number?: string | null
  tracking_token?: string | null
  notes?: string | null
  source?: string | null
  item_count: number | null
  allowed_transitions: OrderStatus[]
  is_cancellable?: boolean
  customer?: {
    id: number
    name: string
    email?: string | null
    phone?: string | null
  } | null
  store?: { id: number; name: string } | null
  items?: OrderItem[]
  status_history?: OrderStatusHistoryEntry[]
  payment_history?: OrderPaymentHistoryEntry[]
  placed_at?: string | null
  cancelled_at?: string | null
  shipped_at?: string | null
  delivered_at?: string | null
  created_at?: string | null
  updated_at?: string | null
}
