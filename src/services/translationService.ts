import { api } from '@/lib/axiosClient'
import type {
  GenerateTranslationsPayload,
  GenerateTranslationsResult,
  RegenerateTranslationPayload,
  SaveTranslationsResult,
  TranslationEntityCatalog,
  TranslationOverview,
  TranslationRow,
  TranslationSaveInput,
  TranslationSurface,
  TranslationUsage,
} from '@/types/translations'

/**
 * AI translation review.
 *
 * One generic service serves every translatable record because the backend
 * registry already knows the fields. The surface selects the route group:
 * merchant content is `/tenant/translations`, Dukavo's own marketing content is
 * `/platform/translations`. The server resolves the record inside that surface,
 * so a foreign id is a 404 rather than a leak.
 */

function base(surface: TranslationSurface): string {
  return surface === 'platform' ? '/platform/translations' : '/tenant/translations'
}

/** The entity catalogue and the platform-supported language codes. */
export function fetchTranslationEntities(
  surface: TranslationSurface = 'tenant',
): Promise<TranslationEntityCatalog> {
  return api.get<TranslationEntityCatalog>(`${base(surface)}/entities`)
}

/** Today's AI usage for the cost note on the review screen. */
export function fetchTranslationUsage(
  surface: TranslationSurface = 'tenant',
  mine = false,
): Promise<TranslationUsage> {
  return api.get<TranslationUsage>(`${base(surface)}/usage`, { mine: mine ? 1 : undefined })
}

/** The review payload for one record: sources, targets and every row. */
export function fetchTranslations(
  surface: TranslationSurface,
  entity: string,
  recordId: number,
  options: { fields?: string[]; sourceLocale?: string | null } = {},
): Promise<TranslationOverview> {
  return api.get<TranslationOverview>(`${base(surface)}/${entity}/${recordId}`, {
    fields: options.fields && options.fields.length > 0 ? options.fields : undefined,
    source_locale: options.sourceLocale ?? undefined,
  })
}

/**
 * Save merchant-authored copy from the inline per-language editor.
 *
 * This is not the AI path: a person typed the text and pressed save, so the
 * server approves and mirrors it immediately. Omitted fields are left untouched;
 * an empty value is an omission rather than a request to erase published copy.
 */
export function saveTranslations(
  surface: TranslationSurface,
  entity: string,
  recordId: number,
  translations: TranslationSaveInput,
): Promise<SaveTranslationsResult> {
  return api.put<SaveTranslationsResult>(`${base(surface)}/${entity}/${recordId}`, {
    translations,
  })
}

/** Generate proposals. Nothing becomes public until an explicit approval. */
export function generateTranslations(  surface: TranslationSurface,
  entity: string,
  recordId: number,
  payload: GenerateTranslationsPayload,
): Promise<GenerateTranslationsResult> {
  return api.post<GenerateTranslationsResult>(
    `${base(surface)}/${entity}/${recordId}/generate`,
    payload,
  )
}

/** Edit a proposal by hand; the row returns to review and is marked manual. */
export function updateTranslation(
  surface: TranslationSurface,
  id: number,
  translatedText: string,
): Promise<TranslationRow> {
  return api.patch<TranslationRow>(`${base(surface)}/${id}`, {
    translated_text: translatedText,
  })
}

/** Approve one row and publish its copy. */
export function approveTranslation(
  surface: TranslationSurface,
  id: number,
): Promise<TranslationRow> {
  return api.post<TranslationRow>(`${base(surface)}/${id}/approve`)
}

/** Reject a proposal, optionally with a reason for the audit trail. */
export function rejectTranslation(
  surface: TranslationSurface,
  id: number,
  reason?: string | null,
): Promise<TranslationRow> {
  return api.post<TranslationRow>(`${base(surface)}/${id}/reject`, {
    reason: reason ?? undefined,
  })
}

/**
 * Regenerate one row. The server refuses a manually edited or already approved
 * copy unless `confirm_overwrite` is true, which is why the caller must have
 * shown an explicit confirmation first.
 */
export function regenerateTranslation(
  surface: TranslationSurface,
  id: number,
  payload: RegenerateTranslationPayload = {},
): Promise<GenerateTranslationsResult> {
  return api.post<GenerateTranslationsResult>(`${base(surface)}/${id}/regenerate`, payload)
}

/**
 * Approve exactly the ids the merchant selected. The server refuses a partial
 * match, so this can never approve a row from another record.
 */
export function approveTranslations(
  surface: TranslationSurface,
  entity: string,
  recordId: number,
  ids: number[],
): Promise<{ approved: TranslationRow[] }> {
  return api.post<{ approved: TranslationRow[] }>(
    `${base(surface)}/${entity}/${recordId}/approve-all`,
    { ids },
  )
}
