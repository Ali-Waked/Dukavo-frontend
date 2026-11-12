import { api } from '@/lib/axiosClient'
import type {
  AiProviderCredential,
  TenantAiConnectionTest,
  TenantAiCredentialOverview,
  TenantAiSettings,
  TenantAiUsage,
} from '@/types/aiAdmin'

/**
 * The workspace's own AI settings.
 *
 * Strictly the merchant half of the AI surface: which features run here, the
 * workspace's consumption, and — only while the platform has enabled
 * bring-your-own-key — the merchant's own provider credentials. No provider
 * administration, routing or prompts ever travels through these routes, and a
 * workspace can only see its own rows.
 */

const BASE = '/tenant/ai-settings'

export async function fetchTenantAiSettings(): Promise<TenantAiSettings> {
  return api.get<TenantAiSettings>(`${BASE}`)
}

export type UpdateTenantAiSettingsPayload = {
  features?: Record<string, boolean>
  byok_opt_in?: boolean
}

export async function updateTenantAiSettings(
  payload: UpdateTenantAiSettingsPayload,
): Promise<TenantAiSettings> {
  return api.patch<TenantAiSettings>(`${BASE}`, payload)
}

export async function fetchTenantAiUsage(days?: number): Promise<TenantAiUsage> {
  return api.get<TenantAiUsage>(`${BASE}/usage`, { days })
}

/**
 * The workspace's credentials plus the providers it may bring a key for.
 * While the platform has not enabled BYOK the write endpoints refuse (403);
 * reading stays available so the page can explain that posture.
 */
export async function fetchTenantAiCredentials(): Promise<TenantAiCredentialOverview> {
  return api.get<TenantAiCredentialOverview>(`${BASE}/credentials`)
}

export type StoreTenantAiCredentialPayload = {
  provider: string
  api_key: string
  base_url?: string | null
  model?: string | null
}

export async function storeTenantAiCredential(
  payload: StoreTenantAiCredentialPayload,
): Promise<AiProviderCredential> {
  return api.post<AiProviderCredential>(`${BASE}/credentials`, payload)
}

/** Exercises the workspace's own key or nothing — never the platform's. */
export async function testTenantAiCredential(provider: string): Promise<TenantAiConnectionTest> {
  return api.post<TenantAiConnectionTest>(`${BASE}/credentials/test`, { provider })
}

export async function revokeTenantAiCredential(credentialId: number): Promise<AiProviderCredential> {
  return api.delete<AiProviderCredential>(`${BASE}/credentials/${credentialId}`)
}
