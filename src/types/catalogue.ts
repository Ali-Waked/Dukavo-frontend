import type { ProductStatus, InventoryMovementType, StoreStatus } from './enums'

export interface ProductVariant {
  id: number
  product_id: number
  name: string
  description?: string | null
  sku: string | null
  barcode?: string | null
  price: number
  cost: number
  is_default: boolean
  position: number
  /** Present when the request carried a `locale` query parameter. */
  localized_name?: string
  localized_description?: string | null
  stock?: {
    quantity: number
    reserved: number
    available: number
  }
}

export interface ProductImage {
  id: number
  product_id?: number
  product_variant_id?: number | null
  url?: string
  path?: string
  disk?: string
  alt_text: string | null
  caption?: string | null
  /** Present when the request carried a `locale` query parameter. */
  localized_alt_text?: string | null
  localized_caption?: string | null
  position?: number
  is_primary?: boolean
}

/** One row of the canonical specification table (`label: value` in translations). */
export interface ProductSpecification {
  label: string
  value: string
}

/**
 * Prose resolved in one language, with canonical fallbacks.
 *
 * The canonical product columns stay the source of truth; this is the
 * merchant-facing view of what the storefront would serve in `locale`.
 */
export interface LocalizedProduct {
  name: string
  slug: string
  short_description: string | null
  description: string | null
  highlights: string[]
  features: string[]
  specifications: ProductSpecification[]
  tags: string[]
  seo_title: string | null
  seo_description: string | null
  seo_keywords: string | null
}

/** locale → field → merchant-authored text, for the inline language tabs. */
export type ProductTranslations = Record<string, Record<string, string | null>>

export interface Product {
  id: number
  store_id: number | null
  category_id: number | null
  name: string
  slug: string
  sku: string | null
  description?: string | null
  short_description?: string | null
  highlights?: string[]
  features?: string[]
  specifications?: ProductSpecification[]
  tags?: string[]
  seo_title?: string | null
  seo_description?: string | null
  seo_keywords?: string | null
  /** locale → approved localized slug. The canonical `slug` always resolves. */
  localized_slugs?: Record<string, string>
  /** Present when the request carried a `locale` query parameter. */
  localized?: LocalizedProduct
  status: ProductStatus
  status_label: string
  price: number
  cost: number
  currency: string
  is_taxable: boolean
  category?: { id: number; name: string } | null
  variants?: ProductVariant[]
  images?: ProductImage[]
  stock?: {
    quantity: number
    reserved: number
    available: number
  }
  created_at?: string | null
  updated_at?: string | null
}

export interface Category {
  id: number
  parent_id: number | null
  name: string
  name_ar?: string | null
  localized_name?: string
  slug: string
  description?: string | null
  description_ar?: string | null
  localized_description?: string | null
  is_active: boolean
  sort_order: number
  locale?: string
  parent?: {
    id: number
    name: string
    name_ar?: string | null
    localized_name?: string
  } | null
  children?: Category[]
  products_count?: number
  created_at?: string | null
  updated_at?: string | null
}

export interface Inventory {
  id: number
  store_id: number | null
  product_id: number
  product_variant_id: number | null
  quantity: number
  reserved_quantity: number
  available: number
  low_stock_threshold: number
  is_low_stock: boolean
  product?: { id: number; name: string; sku: string | null } | null
  variant?: { id: number; name: string; sku: string | null } | null
  store?: { id: number; name: string } | null
  updated_at?: string | null
}

export interface InventoryMovement {
  id: number
  inventory_id?: number
  type: InventoryMovementType
  type_label?: string
  quantity: number
  balance_after?: number
  reference?: string | null
  note?: string | null
  created_at?: string | null
}

export interface Store {
  id: number
  tenant_id: number
  name: string
  name_ar?: string | null
  localized_name?: string
  slug: string
  status: StoreStatus
  status_label?: string
  description?: string | null
  description_ar?: string | null
  localized_description?: string | null
  logo_url?: string | null
  storefront_enabled?: boolean
  locale?: string
  email?: string | null
  phone?: string | null
  /** ISO 3166-1 alpha-2 market where the store is legally established. */
  country?: string | null
  currency: string
  currency_name?: string | null
  currency_symbol?: string | null
  currency_decimals?: number
  currency_updated_at?: string | null
  timezone: string
  /** Languages this storefront can be browsed in; AI translation targets this list. */
  enabled_locales?: string[] | null
  /** Canonical language the store's own copy is written in. */
  default_locale?: string | null
  direction?: 'ltr' | 'rtl'
  is_default: boolean
  products_count?: number
  created_at?: string | null
  updated_at?: string | null
}
