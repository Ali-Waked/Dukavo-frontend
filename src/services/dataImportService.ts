import { api, apiOrigin } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'

export type DataImportType =
  | 'categories'
  | 'products'
  | 'product_variants'
  | 'product_images'
  | 'inventory'
export type DataImportStrategy =
  | 'create_only'
  | 'update_only'
  | 'create_or_update'
  | 'skip_duplicates'
  | 'validate_only'

export type DataTransferFormat = 'csv' | 'xlsx'

/** Formats this tenant's backend can actually read, not a hardcoded UI list. */
export interface ImportCapabilities {
  formats: DataTransferFormat[]
  supports_xlsx: boolean
  max_upload_size_kb: number
  max_archive_size_kb: number
  max_rows_per_import: number
}

export type DataImportStatus =
  | 'requested'
  | 'uploaded'
  | 'inspecting'
  | 'mapping'
  | 'validating'
  | 'awaiting_confirmation'
  | 'queued'
  | 'processing'
  | 'completed'
  | 'completed_with_errors'
  | 'failed'
  | 'expired'
  | 'cancelled'

export interface DataImportOperation {
  id: string
  direction: 'import' | 'export'
  type: DataImportType
  strategy?: DataImportStrategy | null
  status: DataImportStatus
  store_id?: number | null
  store?: { id: number; name: string; slug: string } | null
  user?: { id: number; name: string; email: string } | null
  original_filename?: string | null
  file_size?: number | null
  total_rows?: number
  processed_rows?: number
  valid_rows?: number
  invalid_rows?: number
  created_rows?: number
  updated_rows?: number
  skipped_rows?: number
  failed_rows?: number
  progress?: Record<string, unknown> | null
  result_summary?: Record<string, unknown> | null
  file_meta?: Record<string, unknown> | null
  mapping?: unknown
  /** Human-authored bulk row corrections, flattened by the server. */
  row_corrections?: RowCorrection[] | null
  template_version?: string | null
  options?: Record<string, unknown> | null
  queued_at?: string | null
  started_at?: string | null
  completed_at?: string | null
  expires_at?: string | null
  download_url?: string | null
  failure_reason?: string | null
  created_at?: string | null
  updated_at?: string | null
}

export interface DataImportRowResult {
  id: number
  row_number: number
  sheet?: string | null
  status: string
  entity_type?: string | null
  entity_id?: number | null
  match_reference?: string | null
  errors: Array<Record<string, unknown>>
  warnings: Array<Record<string, unknown>>
  meta: Record<string, unknown>
  created_at?: string | null
  updated_at?: string | null
}

/**
 * One human-authored override of a mapped field on one file row.
 *
 * A correction is data, not authorisation: the server still validates the
 * resulting row, and the import only reads it through a fresh preview.
 */
export interface RowCorrection {
  row: number
  field: string
  value: string | null
}

export interface CorrectionsResult {
  operation: DataImportOperation
  applied: number
  replaced: boolean
  /** Always true: saving or clearing corrections discards the old preview. */
  needs_preview: boolean
}

export interface AiImportMappingSuggestion {
  header_index: number
  header: string
  field: string
  rationale: string
}

export interface AiImportRowCorrection {
  row: number
  field: string
  value: string | null
  rationale: string
}

/**
 * Advisory output of the import assistant.
 *
 * The server has already sanitised every entry against the real headers,
 * schema and invalid rows. Nothing here is applied until the merchant submits
 * an explicit correction or mapping.
 */
export interface AiImportSuggestion {
  summary: string
  mapping_suggestions: AiImportMappingSuggestion[]
  row_corrections: AiImportRowCorrection[]
  warnings: string[]
  notice: string
  usage: {
    model: string
    input_tokens: number
    output_tokens: number
    total_tokens: number
  }
}

export interface ImportInspection {
  headers: string[]
  sample_rows: Array<Array<string | null>>
  total_rows: number
  suggestions: {
    mappings: Record<
      string,
      {
        header: string
        normalized: string
        field: string | null
        confidence: number
        suggestions: string[]
      }
    >
    duplicates: string[]
    missing_required: string[]
  }
  warnings?: string[]
}

export interface ImportPreviewResult {
  operation: DataImportOperation
  summary: {
    stats: {
      total: number
      valid: number
      invalid: number
      duplicate: number
      create: number
      update: number
      skip: number
      /** P4 inventory preview adds movement counters alongside the usual counts. */
      opening?: number
      receipt?: number
      adjustment?: number
      transfer?: number
    }
    strategy: DataImportStrategy
    template_version?: string | null
  }
  mapping_warnings: {
    mapping: Array<string | null>
    duplicates: string[]
    missing_required: string[]
  }
}

interface UploadResponse {
  operation: DataImportOperation
  inspection: ImportInspection
}

interface MappingResponse {
  operation: DataImportOperation
  mapping_check: {
    mapping: Array<string | null>
    duplicates: string[]
    missing_required: string[]
  }
}

export const dataImportService = {
  list(params?: Record<string, unknown>): Promise<Paginated<DataImportOperation>> {
    return api.list<DataImportOperation>('/tenant/imports', params)
  },

  capabilities(): Promise<ImportCapabilities> {
    return api.get<ImportCapabilities>('/tenant/imports/capabilities')
  },

  get(operationId: string): Promise<DataImportOperation> {
    return api.get<DataImportOperation>(`/tenant/imports/${operationId}`)
  },

  templateUrl(type: DataImportType, format: DataTransferFormat, locale: 'en' | 'ar' = 'en'): string {
    const base = apiOrigin.replace(/\/$/, '')
    return `${base}/api/v1/tenant/imports/templates/${type}?format=${encodeURIComponent(format)}&locale=${encodeURIComponent(locale)}`
  },

  async downloadTemplate(
    type: DataImportType,
    format: DataTransferFormat,
    locale: 'en' | 'ar' = 'en',
  ): Promise<void> {
    const response = await api.raw.get<Blob>(`/tenant/imports/templates/${type}`, {
      params: { format, locale },
      responseType: 'blob',
    })
    const disposition = response.headers['content-disposition'] as string | undefined
    const match = disposition?.match(/filename="?([^";]+)"?/)
    const filename = match?.[1] || `${type}-import-template-${locale}.${format}`
    const url = window.URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },

  create(payload: {
    type: DataImportType
    strategy?: DataImportStrategy
    store_id?: number | null
    locale?: 'en' | 'ar'
  }): Promise<DataImportOperation> {
    return api.post<DataImportOperation>('/tenant/imports', payload)
  },

  upload(operationId: string, file: File): Promise<UploadResponse> {
    const form = new FormData()
    form.append('file', file)
    return api.post<UploadResponse>(`/tenant/imports/${operationId}/upload`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  uploadArchive(operationId: string, archive: File): Promise<{ operation: DataImportOperation }> {
    const form = new FormData()
    form.append('archive', archive)
    return api.post<{ operation: DataImportOperation }>(`/tenant/imports/${operationId}/archive`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  },

  inspect(operationId: string): Promise<UploadResponse> {
    return api.post<UploadResponse>(`/tenant/imports/${operationId}/inspect`)
  },

  saveMapping(
    operationId: string,
    mapping: Record<string, string | null>,
    strategy?: DataImportStrategy,
  ): Promise<MappingResponse> {
    return api.post<MappingResponse>(`/tenant/imports/${operationId}/mapping`, {
      mapping,
      strategy,
    })
  },

  preview(
    operationId: string,
    payload?: {
      strategy?: DataImportStrategy
      store_id?: number | null
      /** Required to preview inventory opening balances. */
      confirm_opening_balance?: boolean
    },
  ): Promise<ImportPreviewResult> {
    return api.post<ImportPreviewResult>(`/tenant/imports/${operationId}/preview`, payload ?? {})
  },

  execute(operationId: string): Promise<DataImportOperation> {
    return api.post<DataImportOperation>(`/tenant/imports/${operationId}/execute`)
  },

  saveCorrections(
    operationId: string,
    corrections: RowCorrection[],
    replace = true,
  ): Promise<CorrectionsResult> {
    return api.post<CorrectionsResult>(`/tenant/imports/${operationId}/corrections`, {
      corrections,
      replace,
    })
  },

  clearCorrections(operationId: string): Promise<CorrectionsResult> {
    return api.delete<CorrectionsResult>(`/tenant/imports/${operationId}/corrections`)
  },

  /** Ask the configured provider for advisory mapping/row suggestions. */
  aiSuggestions(operationId: string): Promise<AiImportSuggestion> {
    return api.post<AiImportSuggestion>(`/tenant/imports/${operationId}/ai-suggestions`)
  },

  cancel(operationId: string): Promise<DataImportOperation> {
    return api.post<DataImportOperation>(`/tenant/imports/${operationId}/cancel`)
  },

  retry(operationId: string): Promise<DataImportOperation> {
    return api.post<DataImportOperation>(`/tenant/imports/${operationId}/retry`)
  },

  results(
    operationId: string,
    params?: Record<string, unknown>,
  ): Promise<Paginated<DataImportRowResult>> {
    return api.list<DataImportRowResult>(`/tenant/imports/${operationId}/results`, params)
  },

  /** Download the server-generated CSV report of failed and warned rows. */
  async downloadErrorReport(operationId: string): Promise<void> {
    const response = await api.raw.get<Blob>(`/tenant/imports/${operationId}/errors`, {
      params: { format: 'csv' },
      responseType: 'blob',
      headers: { Accept: 'text/csv' },
    })
    const disposition = response.headers['content-disposition'] as string | undefined
    const match = disposition?.match(/filename="?([^";]+)"?/)
    const filename = match?.[1] || `import-errors-${operationId.slice(0, 8)}.csv`
    const url = window.URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },
}

/* -------------------------------------------------------------------------- */
/* Universal export (P5 API, P6 UI)                                           */
/* -------------------------------------------------------------------------- */

export type DataExportType =
  | 'products'
  | 'product_variants'
  | 'categories'
  | 'inventory'
  | 'customers'
  | 'orders'

export type DataExportFormat = DataTransferFormat

export interface ExportColumnMeta {
  key: string
  label: string
}

export interface ExportSchema {
  type: DataExportType
  label: string
  entity_permission: string
  default_columns: string[]
  columns: ExportColumnMeta[]
  filters: string[]
  /** Advertised by the backend so the UI never offers unavailable formats. */
  formats: DataExportFormat[]
}

export interface DataExportFilters {
  store_id?: number | null
  search?: string
  status?: string
  payment_status?: string
  is_active?: boolean | null
  low_stock?: boolean | null
  created_from?: string
  created_to?: string
  placed_from?: string
  placed_to?: string
}

export interface DataExportOperation extends Omit<DataImportOperation, 'direction' | 'type'> {
  direction: 'export'
  type: DataExportType
  options?: {
    format?: DataExportFormat
    columns?: string[]
    filters?: DataExportFilters
    locale?: 'en' | 'ar'
    notes?: string | null
  } | null
}

export interface CreateExportPayload {
  type: DataExportType
  format?: DataExportFormat
  columns?: string[]
  filters?: DataExportFilters
  store_id?: number | null
  locale?: 'en' | 'ar'
  notes?: string | null
}

export const dataExportService = {
  list(params?: Record<string, unknown>): Promise<Paginated<DataExportOperation>> {
    return api.list<DataExportOperation>('/tenant/exports', params)
  },

  get(operationId: string): Promise<DataExportOperation> {
    return api.get<DataExportOperation>(`/tenant/exports/${operationId}`)
  },

  schema(type: DataExportType, locale: 'en' | 'ar' = 'en'): Promise<ExportSchema> {
    return api.get<ExportSchema>(`/tenant/exports/schema/${type}`, { locale })
  },

  create(payload: CreateExportPayload): Promise<DataExportOperation> {
    return api.post<DataExportOperation>('/tenant/exports', payload)
  },

  async download(operation: DataExportOperation): Promise<void> {
    const response = await api.raw.get<Blob>(
      `/tenant/exports/${operation.id}/download`,
      { responseType: 'blob' },
    )
    const disposition = response.headers['content-disposition'] as string | undefined
    const match = disposition?.match(/filename="?([^";]+)"?/)
    const extension = operation.options?.format === 'xlsx' ? 'xlsx' : 'csv'
    const filename = match?.[1] || `${operation.type}-export.${extension}`
    const url = window.URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },
}
