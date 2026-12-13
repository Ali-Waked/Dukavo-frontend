import type { OrderStatus, PaymentStatus } from './enums'

/**
 * Public shopfront contracts.
 *
 * These mirror `App\Http\Resources\Storefront\*` exactly. They are deliberately
 * separate from the merchant catalogue types: a shopper never receives cost,
 * internal ids or other stores' stock, so reusing the admin types would imply
 * fields the public API does not send.
 */

export interface StorefrontSocialLinks {
  facebook?: string | null
  instagram?: string | null
  tiktok?: string | null
}

export interface StorefrontSettings {
  tagline?: string | null
  tagline_ar?: string | null
  about?: string | null
  about_ar?: string | null
  hero_image_url?: string | null
  contact_email?: string | null
  contact_phone?: string | null
  whatsapp_number?: string | null
  address?: string | null
  address_ar?: string | null
  social?: StorefrontSocialLinks
  opening_hours?: string | null
  opening_hours_ar?: string | null
  delivery_note?: string | null
  delivery_note_ar?: string | null
  return_policy?: string | null
  return_policy_ar?: string | null
  show_out_of_stock?: boolean
  meta_title?: string | null
  meta_title_ar?: string | null
  meta_description?: string | null
  meta_description_ar?: string | null
}

export interface PublicStorefront {
  name: string
  slug: string
  tenant_slug: string
  description?: string | null
  logo_url?: string | null
  email?: string | null
  phone?: string | null
  currency: string
  currency_name?: string | null
  currency_symbol?: string | null
  currency_decimals?: number | null
  timezone?: string | null
  locale?: string
  direction?: 'ltr' | 'rtl'
  default_locale?: string
  enabled_locales?: string[]
  settings: StorefrontSettings
}

export interface PublicCategory {
  slug: string
  name: string
  description?: string | null
  products_count: number
  locale?: string
}

export interface PublicProductVariant {
  id: number
  name: string
  description?: string | null
  sku?: string | null
  price: number
  is_default: boolean
  available: number
  in_stock: boolean
}

export interface PublicProductImage {
  url: string
  alt_text?: string | null
  caption?: string | null
  is_primary?: boolean
}

export interface PublicProductSpecification {
  label: string
  value: string
}

/** The copy search engines should index for the resolved language. */
export interface PublicProductSeo {
  title?: string | null
  description?: string | null
  keywords?: string | null
}

export interface PublicProduct {
  /** The requested language's slug when it has one, else the canonical slug. */
  slug: string
  canonical_slug: string
  localized_slugs?: Record<string, string>
  name: string
  short_description?: string | null
  description?: string | null
  highlights?: string[]
  features?: string[]
  specifications?: PublicProductSpecification[]
  tags?: string[]
  seo?: PublicProductSeo
  price: number
  currency: string
  is_taxable: boolean
  in_stock: boolean
  available: number
  category?: { slug: string; name: string } | null
  images?: PublicProductImage[]
  variants: PublicProductVariant[]
  locale?: string
  direction?: 'ltr' | 'rtl'
  default_locale?: string
  available_locales?: string[]
  created_at?: string | null
}

export type PublicProductSort = 'newest' | 'price_asc' | 'price_desc' | 'name'

export interface PublicProductFilters {
  page?: number
  per_page?: number
  search?: string
  category?: string
  sort?: PublicProductSort
  /** Requested storefront language; the server resolves the fallback chain. */
  locale?: string
}

/** Customer-facing copy for one delivery option. */
export interface ShippingZoneCopy {
  name?: string | null
  description?: string | null
  method_name?: string | null
  method_description?: string | null
  delivery_instructions?: string | null
  terms?: string | null
}

/**
 * A delivery rule plus its copy.
 *
 * Public responses resolve the copy to the request language, so `name`,
 * `method_name` and friends are already readable. Merchant responses also
 * carry both language columns, the raw `translations` document and the
 * server-resolved `localized` copy so the editor can show two tabs without
 * inventing a second record.
 */
export interface ShippingZone extends ShippingZoneCopy {
  id: number
  name: string
  city?: string | null
  areas: string[]
  fee: number
  free_shipping_threshold?: number | null
  is_active: boolean
  sort_order: number
  locale?: string
  name_ar?: string | null
  description_ar?: string | null
  method_name_ar?: string | null
  method_description_ar?: string | null
  delivery_instructions_ar?: string | null
  terms_ar?: string | null
  translations?: Record<string, ShippingZoneCopy>
  localized?: ShippingZoneCopy
  created_at?: string | null
  updated_at?: string | null
}

export interface ShippingZonePayload extends ShippingZoneCopy {
  name: string
  city?: string | null
  areas?: string[] | null
  fee: number
  free_shipping_threshold?: number | null
  is_active?: boolean
  sort_order?: number
  translations?: Record<string, ShippingZoneCopy>
}

export type PaymentMethodCode = 'cod' | 'bank_transfer' | 'online'

/** One server-resolved rail behind the high-level `online` method. */
export interface OnlinePaymentMethod {
  code: string
  label: string
  description: string
  kind: string
  provider: string
  provider_name: string
  environment: 'sandbox' | 'live'
}

export interface PaymentMethodOption {
  code: PaymentMethodCode
  label: string
  description: string
  available: boolean
  unavailable_reason?: string | null
  instructions?: string | null
  /** Present on the `online` option only. */
  methods: OnlinePaymentMethod[]
}

export interface StorePaymentSettings {
  cod_enabled: boolean
  cod_instructions?: string | null
  bank_transfer_enabled: boolean
  bank_transfer_instructions?: string | null
}

export interface StorePaymentResponse {
  settings: StorePaymentSettings
  methods: PaymentMethodOption[]
}

export interface MerchantStorefrontSettings {
  store_id: number
  name: string
  name_ar?: string | null
  localized_name?: string
  slug: string
  status: string
  description?: string | null
  description_ar?: string | null
  localized_description?: string | null
  logo_url?: string | null
  storefront_enabled: boolean
  currency: string
  locale?: string
  settings: StorefrontSettings
  localized_settings?: StorefrontSettings
  updated_at?: string | null
}

export interface MerchantStorefrontPayload {
  storefront_enabled?: boolean
  name?: string
  name_ar?: string | null
  description?: string | null
  description_ar?: string | null
  logo_url?: string | null
  settings?: StorefrontSettings
}

export interface StorefrontCheckoutItem {
  product_variant_id: number
  quantity: number
}

export interface StorefrontShippingAddress {
  contact_name?: string | null
  line_one: string
  line_two?: string | null
  city: string
  state?: string | null
  postal_code?: string | null
  country: string
}

export interface StorefrontCheckoutPayload {
  customer_name: string
  customer_phone: string
  customer_email?: string | null
  area?: string | null
  notes?: string | null
  payment_method: PaymentMethodCode
  /** The specific online rail; always re-resolved by the server. */
  payment_method_code?: string | null
  idempotency_key: string
  shipping_address: StorefrontShippingAddress
  items: StorefrontCheckoutItem[]
}

export interface PublicOrderItem {
  name: string
  sku?: string | null
  quantity: number
  unit_price: number
  line_total: number
}

/** The sanitised payment projection; it never includes provider secrets. */
export interface PublicOrderPayment {
  status: string
  status_label: string
  method_code?: string | null
  attempt_number: number
  amount: number
  currency: string
  provider_name?: string | null
  checkout_url?: string | null
  failure_reason?: string | null
  reference?: string | null
  retry_allowed: boolean
  expires_at?: string | null
  paid_at?: string | null
}

export interface PublicOrder {
  order_number: string
  status: OrderStatus
  status_label: string
  payment_status: PaymentStatus
  payment_status_label: string
  payment_method?: PaymentMethodCode | null
  payment_method_label?: string | null
  payment?: PublicOrderPayment | null
  subtotal: number
  discount_total: number
  tax_total: number
  shipping_total: number
  grand_total: number
  currency: string
  customer_name?: string | null
  customer_phone?: string | null
  customer_email?: string | null
  shipping_address?: StorefrontShippingAddress | Record<string, unknown> | null
  items?: PublicOrderItem[]
  store?: {
    name: string
    slug: string
    email?: string | null
    phone?: string | null
  } | null
  placed_at?: string | null
  /** Only present on the response to the checkout that created the order. */
  tracking_token?: string
}

export interface PublicReturnLine {
  name?: string | null
  sku?: string | null
  quantity: number
  unit_price: number
  refund_amount: number
  condition?: string | null
  condition_label?: string | null
  inventory_outcome?: string | null
  inventory_outcome_label?: string | null
  replacement?: { name?: string | null; sku?: string | null; quantity: number } | null
}

export interface PublicReturnHistory {
  to_status: string
  to_status_label: string
  note?: string | null
  created_at?: string | null
}

/** A customer-safe return case; internal notes and reviewer identity never appear. */
export interface PublicReturn {
  reference: string
  order_number?: string | null
  status: string
  status_label: string
  resolution: string
  resolution_label: string
  reason: string
  reason_label: string
  description?: string | null
  currency: string
  refund_amount?: number | null
  refunded_total: number
  remaining_refundable: number
  price_difference: number
  shipping_responsibility: string
  shipping_responsibility_label: string
  rejection_reason?: string | null
  items?: PublicReturnLine[]
  status_history?: PublicReturnHistory[]
  requested_at?: string | null
  completed_at?: string | null
  cancelled_at?: string | null
}

export interface PublicReturnEligibilityLine {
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

export interface PublicReturnEligibility {
  eligible: boolean
  reason?: string | null
  window_days: number
  window_ends_at?: string | null
  shipping_responsibility: string
  requires_approval: boolean
  allow_exchanges: boolean
  returnable_items: PublicReturnEligibilityLine[]
}

/** A cart line is a local estimate; the server reprices every line on checkout. */
export interface StorefrontCartLine {
  variantId: number
  productSlug: string
  productName: string
  variantName: string
  unitPrice: number
  quantity: number
  currency: string
  imageUrl?: string | null
  available: number
  sku?: string | null
}
