/**
 * AI translation assistant contracts.
 *
 * These mirror `TranslationController`, `TranslationService::present()` and the
 * entity registry exactly. A row is a *proposal* until `status` becomes
 * `approved`; `published_text` is the copy the storefront currently serves, so
 * a stale row can keep the last approved text visible while asking for review.
 */

export type TranslationStatus =
  | 'not_translated'
  | 'generating'
  | 'generated'
  | 'needs_review'
  | 'approved'
  | 'rejected'
  | 'failed'
  | 'stale'

export type TranslationOrigin = 'ai' | 'manual' | 'legacy'

/** Which authenticated surface the record belongs to. */
export type TranslationSurface = 'tenant' | 'platform'

export interface TranslationLocaleOption {
  code: string
  label: string
}

export interface TranslationEntityField {
  key: string
  label: string
  format: 'text' | 'html'
}

export interface TranslationEntityDefinition {
  key: string
  label: string
  tenant_scoped: boolean
  fields: TranslationEntityField[]
}

export interface TranslationEntityCatalog {
  entities: TranslationEntityDefinition[]
  locales: string[]
}

export interface TranslationEntitySummary {
  key: string
  label: string
  id: number
  name: string
  tenant_scoped: boolean
}

export interface TranslationSourceDetection {
  locale: string | null
  confidence: number
  method: string
}

/** One translatable field in one language. */
export interface TranslationRow {
  /** `null` means no row exists yet — the field is simply not translated. */
  id: number | null
  locale: string
  field: string
  status: TranslationStatus
  status_label: string
  translated_text: string | null
  /** The last approved copy the public site serves, even when the row is stale. */
  published_text: string | null
  manually_edited: boolean
  origin: TranslationOrigin | null
  source_locale: string | null
  provider?: string | null
  model?: string | null
  generated_at?: string | null
  reviewed_at?: string | null
  reviewed_by?: number | null
  rejection_reason?: string | null
  updated_at?: string | null
}

export interface TranslationOverview {
  entity: TranslationEntitySummary
  source_locale: string | null
  source_detection: TranslationSourceDetection
  /** True when detection was ambiguous, so the merchant must choose. */
  source_required: boolean
  enabled_locales: string[]
  target_locales: string[]
  fields: TranslationEntityField[]
  sources: Record<string, string>
  /** locale → field → row */
  translations: Record<string, Record<string, TranslationRow>>
  summary: Record<TranslationStatus, number>
}

export interface TranslationLocaleResult {
  locale: string
  status: string
  fields: string[]
  usage: {
    model: string
    input_tokens: number
    output_tokens: number
    total_tokens: number
  }
}

export interface GenerateTranslationsResult {
  source_locale: string
  source_detection: TranslationSourceDetection
  results: Record<string, TranslationLocaleResult>
  translations: Record<string, Record<string, TranslationRow>>
}

export interface TranslationUsage {
  requests: number
  input_tokens: number
  output_tokens: number
  total_tokens: number
  estimated_cost: number
}

export interface GenerateTranslationsPayload {
  fields: string[]
  target_locales?: string[]
  source_locale?: string | null
  confirm_overwrite?: boolean
  protected_terms?: string[]
}

export interface RegenerateTranslationPayload {
  confirm_overwrite?: boolean
  protected_terms?: string[]
}

/** locale → field → merchant-authored text, for the inline language editor. */
export type TranslationSaveInput = Record<string, Record<string, string | null>>

export interface SaveTranslationsResult {
  translations: TranslationRow[]
}
