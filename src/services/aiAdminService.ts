import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  AiActivityLog,
  AiAdminOverview,
  AiAdminSettings,
  AiAdminUsage,
  AiErrorCategoryInfo,
  AiPromptTemplate,
  AiPromptVersion,
  AiProvider,
  AiProviderCatalogEntry,
  AiProviderCredential,
  AiProviderModel,
  AiRegisteredCatalogEntry,
  AiTask,
  AiTaskRoute,
  AiConnectionTestResponse,
  AiModelDiscoveryResponse,
} from '@/types/aiAdmin'

/**
 * Platform AI administration.
 *
 * These endpoints manage the provider catalogue, task routing, prompts and
 * usage telemetry for the whole platform. Credentials are written once and
 * read back only masked; nothing here ever returns a key.
 */

const BASE = '/platform/ai/admin'

/* ------------------------------------------------------------------ reading */

export async function fetchAiAdminOverview(days?: number): Promise<AiAdminOverview> {
  return api.get<AiAdminOverview>(`${BASE}/overview`, { days })
}

export async function fetchAiAdminSettings(): Promise<AiAdminSettings> {
  return api.get<AiAdminSettings>(`${BASE}/settings`)
}

export async function fetchAiAdminUsage(days?: number): Promise<AiAdminUsage> {
  return api.get<AiAdminUsage>(`${BASE}/usage`, { days })
}

export async function fetchAiProviders(page = 1): Promise<Paginated<AiProvider>> {
  return api.list<AiProvider>(`${BASE}/providers`, { page })
}

export async function fetchAiProviderCatalog(): Promise<AiRegisteredCatalogEntry[]> {
  const result = await api.get<{ entries: AiRegisteredCatalogEntry[] }>(`${BASE}/providers/catalog`)

  return result.entries
}

export async function fetchAiProviderCredentials(
  providerId: number,
  page = 1,
): Promise<Paginated<AiProviderCredential>> {
  return api.list<AiProviderCredential>(`${BASE}/providers/${providerId}/credentials`, { page })
}

export async function fetchAiProviderModels(providerId: number): Promise<Paginated<AiProviderModel>> {
  return api.list<AiProviderModel>(`${BASE}/providers/${providerId}/models`)
}

export async function fetchAiTasks(page = 1): Promise<Paginated<AiTask>> {
  return api.list<AiTask>(`${BASE}/tasks`, { page })
}

export async function fetchAiTask(taskId: number): Promise<AiTask> {
  return api.get<AiTask>(`${BASE}/tasks/${taskId}`)
}

export async function fetchAiPrompts(page = 1): Promise<Paginated<AiPromptTemplate>> {
  return api.list<AiPromptTemplate>(`${BASE}/prompts`, { page })
}

export async function fetchAiPromptTemplate(templateId: number): Promise<AiPromptTemplate> {
  return api.get<AiPromptTemplate>(`${BASE}/prompts/${templateId}`)
}

export type AiActivityLogFilters = {
  provider?: string
  task?: string
  feature?: string
  status?: string
  error_category?: string
  correlation_id?: string
  tenant_id?: number
  user_id?: number
  cache_hit?: boolean
  from?: string
  until?: string
}

export async function fetchAiActivityLogs(
  filters: AiActivityLogFilters = {},
  page = 1,
): Promise<Paginated<AiActivityLog>> {
  return api.list<AiActivityLog>(`${BASE}/activity-logs`, { ...filters, page })
}

export async function fetchAiErrorCategories(): Promise<AiErrorCategoryInfo[]> {
  const result = await api.get<{ categories: AiErrorCategoryInfo[] }>(`${BASE}/activity-logs/categories`)

  return result.categories
}

/* ----------------------------------------------------------------- providers */

export type RegisterAiProviderPayload = {
  key: string
  name?: string
  enabled?: boolean
  priority?: number
  notes?: string | null
}

export type UpdateAiProviderPayload = {
  name?: string
  enabled?: boolean
  priority?: number
  notes?: string | null
}

export async function registerAiProvider(payload: RegisterAiProviderPayload): Promise<AiProvider> {
  return api.post<AiProvider>(`${BASE}/providers`, payload)
}

export async function updateAiProvider(providerId: number, payload: UpdateAiProviderPayload): Promise<AiProvider> {
  return api.patch<AiProvider>(`${BASE}/providers/${providerId}`, payload)
}

/* -------------------------------------------------------------- credentials */

export type StoreAiCredentialPayload = {
  api_key: string
  base_url?: string | null
  model?: string | null
}

export async function storeAiProviderCredential(
  providerId: number,
  payload: StoreAiCredentialPayload,
): Promise<AiProviderCredential> {
  return api.post<AiProviderCredential>(`${BASE}/providers/${providerId}/credentials`, payload)
}

export async function revokeAiProviderCredential(
  providerId: number,
  credentialId: number,
): Promise<AiProviderCredential> {
  return api.delete<AiProviderCredential>(`${BASE}/providers/${providerId}/credentials/${credentialId}`)
}

/** Exercises the platform credential only — never a tenant's key. */
export async function testAiProviderConnection(providerId: number): Promise<AiConnectionTestResponse> {
  return api.post<AiConnectionTestResponse>(`${BASE}/providers/${providerId}/test-connection`)
}

/* ------------------------------------------------------------------- models */

export type StoreAiModelPayload = {
  key: string
  display_name: string
  capabilities: string[]
  is_active?: boolean
  is_default?: boolean
  input_price?: number | null
  output_price?: number | null
  context_window?: number | null
  notes?: string | null
}

export type UpdateAiModelPayload = {
  display_name?: string
  capabilities?: string[]
  is_active?: boolean
  is_default?: boolean
  input_price?: number | null
  output_price?: number | null
  context_window?: number | null
  notes?: string | null
}

export async function createAiProviderModel(
  providerId: number,
  payload: StoreAiModelPayload,
): Promise<AiProviderModel> {
  return api.post<AiProviderModel>(`${BASE}/providers/${providerId}/models`, payload)
}

export async function updateAiProviderModel(modelId: number, payload: UpdateAiModelPayload): Promise<AiProviderModel> {
  return api.patch<AiProviderModel>(`${BASE}/models/${modelId}`, payload)
}

export async function deleteAiProviderModel(modelId: number): Promise<void> {
  await api.delete(`${BASE}/models/${modelId}`)
}

/**
 * Reconcile the declared model list with the provider's own `/models`.
 *
 * Additive and reversible: unknown identifiers are added, retired ones are
 * marked inactive, and operator-entered prices and capabilities survive.
 */
export async function discoverAiProviderModels(providerId: number): Promise<AiModelDiscoveryResponse> {
  return api.post<AiModelDiscoveryResponse>(`${BASE}/providers/${providerId}/models/discover`)
}

/* -------------------------------------------------------------------- tasks */

export type UpdateAiTaskPayload = {
  label?: string
  enabled?: boolean
  daily_per_user?: number
  daily_per_tenant?: number
  monthly_per_tenant?: number
  monthly_platform_requests?: number
  max_output_tokens?: number | null
  temperature?: number | null
  timeout_seconds?: number | null
  max_retries?: number | null
}

export type AiTaskRoutePayload = {
  provider_id: number
  model?: string | null
  priority?: number
  is_fallback?: boolean
  max_output_tokens?: number | null
  temperature?: number | null
  timeout_seconds?: number
  max_retries?: number
}

export async function seedAiTasks(): Promise<{ created: number; tasks: string[] }> {
  return api.post<{ created: number; tasks: string[] }>(`${BASE}/tasks/seed`)
}

export async function updateAiTask(taskId: number, payload: UpdateAiTaskPayload): Promise<AiTask> {
  return api.patch<AiTask>(`${BASE}/tasks/${taskId}`, payload)
}

/** Replaces the task's whole chain; the first hop is the primary. */
export async function syncAiTaskRoutes(
  taskId: number,
  routes: AiTaskRoutePayload[],
): Promise<{ task: AiTask; routes: AiTaskRoute[] }> {
  return api.put<{ task: AiTask; routes: AiTaskRoute[] }>(`${BASE}/tasks/${taskId}/routes`, { routes })
}

/* ------------------------------------------------------------------ prompts */

export type StoreAiPromptTemplatePayload = {
  task_key: string
  key: string
  name: string
  description?: string | null
}

export type StoreAiPromptVersionPayload = {
  locale: string
  system_prompt: string
  user_prompt?: string | null
  variables?: string[]
  change_note?: string | null
  activate?: boolean
}

export async function createAiPromptTemplate(payload: StoreAiPromptTemplatePayload): Promise<AiPromptTemplate> {
  return api.post<AiPromptTemplate>(`${BASE}/prompts`, payload)
}

export async function createAiPromptVersion(
  templateId: number,
  payload: StoreAiPromptVersionPayload,
): Promise<AiPromptVersion> {
  return api.post<AiPromptVersion>(`${BASE}/prompts/${templateId}/versions`, payload)
}

export async function activateAiPromptVersion(
  templateId: number,
  versionId: number,
): Promise<AiPromptVersion> {
  return api.post<AiPromptVersion>(`${BASE}/prompts/${templateId}/versions/${versionId}/activate`)
}

/* ------------------------------------------------------ tenant AI access */

export type PlatformTenantAiRow = {
  id: number
  name: string
  slug: string
  status: string
  ai: { available: boolean; state: string; reason: string | null; source: string | null }
  controls_count: number
}

export type TenantAiControl = {
  id: number
  action: string
  status: string
  effective: boolean
  starts_at: string | null
  expires_at: string | null
  is_unlimited: boolean
  reason: string | null
  internal_notes: string | null
  created_at: string | null
  created_by: { id: number; name: string; email: string } | null
  revoked_at: string | null
  revocation_reason: string | null
  revoked_by: { id: number; name: string; email: string } | null
}

export type TenantAiAccessOverview = {
  tenant: { id: number; name: string; slug: string; status: string }
  effective: Record<string, any>
  controls: TenantAiControl[]
  usage: Record<string, any>
}

export async function fetchPlatformAiTenants(params: { page?: number; per_page?: number; search?: string } = {}): Promise<Paginated<PlatformTenantAiRow>> {
  return api.list<PlatformTenantAiRow>('/platform/ai/tenants', params)
}

export async function fetchTenantAiAccess(tenantId: number, days = 30): Promise<TenantAiAccessOverview> {
  return api.get<TenantAiAccessOverview>(`/platform/tenants/${tenantId}/ai-access`, { days })
}

export async function fetchTenantAiAccessHistory(tenantId: number, page = 1): Promise<Paginated<TenantAiControl>> {
  return api.list<TenantAiControl>(`/platform/tenants/${tenantId}/ai-access/history`, { page })
}

export async function grantTenantAiAccess(tenantId: number, payload: { starts_at?: string | null; expires_at?: string | null; is_unlimited?: boolean; reason?: string | null; internal_notes?: string | null }): Promise<any> {
  return api.post(`/platform/tenants/${tenantId}/ai-access/grant`, payload)
}

export async function restrictTenantAiAccess(tenantId: number, payload: { starts_at?: string | null; expires_at?: string | null; is_unlimited?: boolean; reason?: string | null; internal_notes?: string | null }): Promise<any> {
  return api.post(`/platform/tenants/${tenantId}/ai-access/restrict`, payload)
}

export async function suspendTenantAiAccess(tenantId: number, payload: { reason?: string | null; internal_notes?: string | null; is_unlimited?: boolean }): Promise<any> {
  return api.post(`/platform/tenants/${tenantId}/ai-access/suspend`, payload)
}

export async function restoreTenantAiAccess(tenantId: number, payload: { reason?: string | null; internal_notes?: string | null }): Promise<any> {
  return api.post(`/platform/tenants/${tenantId}/ai-access/restore`, payload)
}

export async function revokeTenantAiAccessControl(tenantId: number, controlId: number, payload: { reason?: string | null }): Promise<any> {
  return api.post(`/platform/tenants/${tenantId}/ai-access/controls/${controlId}/revoke`, payload)
}
