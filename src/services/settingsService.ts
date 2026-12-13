import { api } from '@/lib/axiosClient'
import type {
  AuthenticationOverview,
  AuthenticationTestResult,
  ConfigurationValue,
  FirebaseTestResult,
  IntegrationHealth,
  PlatformFeatureFlag,
  PlatformSetting,
  PlatformSystemSummary,
  SettingsCatalogue,
  SettingsHistoryEntry,
  SettingsPermissions,
  SettingsSection,
} from '@/types/settings'

/**
 * Centralised platform configuration.
 *
 * Reads carry the definition of every setting, including where the effective
 * value came from. Writes are per section and partial: only the fields present
 * in the payload change, and `null` clears an override so the environment or
 * application default takes over again.
 */

const BASE = '/platform/settings'

export function fetchSettingsCatalogue(): Promise<SettingsCatalogue> {
  return api.get<SettingsCatalogue>(BASE)
}

export function fetchSettingsSection(category: string): Promise<SettingsSection> {
  return api.get<SettingsSection>(`${BASE}/${category}`)
}

export function updateSettingsSection(
  category: string,
  values: Record<string, ConfigurationValue | ''>,
): Promise<{ category: string; settings: PlatformSetting[] }> {
  return api.put<{ category: string; settings: PlatformSetting[] }>(`${BASE}/${category}`, {
    values,
  })
}

export function fetchPlatformSystem(): Promise<PlatformSystemSummary> {
  return api.get<PlatformSystemSummary>(`${BASE}/system`)
}

export async function fetchFeatureFlags(): Promise<PlatformFeatureFlag[]> {
  const result = await api.get<{ features: PlatformFeatureFlag[] }>(`${BASE}/features`)

  return result.features
}

export async function toggleFeatureFlag(
  key: string,
  enabled: boolean,
): Promise<PlatformFeatureFlag[]> {
  const result = await api.put<{ features: PlatformFeatureFlag[] }>(
    `${BASE}/features/${encodeURIComponent(key)}`,
    { enabled },
  )

  return result.features
}

export async function fetchIntegrationHealth(): Promise<IntegrationHealth[]> {
  const result = await api.get<{ integrations: IntegrationHealth[] }>(`${BASE}/health`)

  return result.integrations
}

export async function checkIntegrationHealth(key: string): Promise<IntegrationHealth> {
  const result = await api.post<{ integration: IntegrationHealth }>(
    `${BASE}/health/${encodeURIComponent(key)}`,
  )

  return result.integration
}

export async function testFirebaseNotification(payload: {
  device_id?: number
  token?: string
  title?: string
  body?: string
}): Promise<FirebaseTestResult> {
  return api.post<FirebaseTestResult>(`${BASE}/firebase/test`, payload)
}

/** Operational facts for the authentication settings, without any secret. */
export function fetchAuthenticationOverview(): Promise<AuthenticationOverview> {
  return api.get<AuthenticationOverview>(`${BASE}/authentication`)
}

/** Probe the stored Google client credentials against Google's token endpoint. */
export function testAuthenticationProvider(): Promise<AuthenticationTestResult> {
  return api.post<AuthenticationTestResult>(`${BASE}/authentication/test`)
}

export async function fetchSettingsHistory(
  limit = 50,
  key?: string,
): Promise<SettingsHistoryEntry[]> {
  const result = await api.get<{ changes: SettingsHistoryEntry[] }>(`${BASE}/history`, {
    limit,
    ...(key ? { key } : {}),
  })

  return result.changes
}

export type { SettingsPermissions }
