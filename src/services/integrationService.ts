import { api } from '@/lib/axiosClient'
import type {
  ChannelConnection,
  ChannelDefinition,
  IntegrationPayload,
  PlatformChannelDetail,
  PlatformChannelSummary,
} from '@/types/integrations'

/**
 * Channel integrations.
 *
 * The merchant surface manages the workspace's own connections; the platform
 * surface only reports availability and health across tenants. Neither response
 * carries a credential value — the API returns field names and configured
 * booleans, so a secret cannot reach the browser by accident.
 */

export async function fetchIntegrations(): Promise<ChannelDefinition[]> {
  const result = await api.get<{ channels: ChannelDefinition[] }>('/tenant/integrations')

  return result.channels
}

export function createIntegration(payload: IntegrationPayload): Promise<ChannelConnection> {
  return api.post<ChannelConnection>('/tenant/integrations', payload)
}

export function updateIntegration(
  id: number,
  payload: IntegrationPayload,
): Promise<ChannelConnection> {
  return api.patch<ChannelConnection>(`/tenant/integrations/${id}`, payload)
}

export function deleteIntegration(id: number): Promise<void> {
  return api.delete<void>(`/tenant/integrations/${id}`)
}

export function testIntegration(id: number): Promise<ChannelConnection> {
  return api.post<ChannelConnection>(`/tenant/integrations/${id}/test`)
}

export function reconnectIntegration(id: number): Promise<ChannelConnection> {
  return api.post<ChannelConnection>(`/tenant/integrations/${id}/reconnect`)
}

export async function fetchPlatformIntegrations(): Promise<PlatformChannelSummary[]> {
  const result = await api.get<{ channels: PlatformChannelSummary[] }>('/platform/integrations')

  return result.channels
}

export function fetchPlatformIntegration(channel: string): Promise<PlatformChannelDetail> {
  return api.get<PlatformChannelDetail>(`/platform/integrations/${channel}`)
}

export function recheckPlatformIntegration(channel: string): Promise<void> {
  return api.post<void>(`/platform/integrations/${channel}/recheck`)
}
