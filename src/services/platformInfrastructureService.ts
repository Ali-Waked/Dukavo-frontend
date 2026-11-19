import { api } from '@/lib/axiosClient'
import {
  INFRASTRUCTURE_API_BASE,
  INFRASTRUCTURE_ENDPOINTS,
  normaliseCatalogueResponse,
} from '@/lib/platformInfrastructure'
import type {
  EmailProviderPayload,
  EmailProviderResource,
  InfrastructureCatalogueResponse,
  InfrastructureHistoryResponse,
  InfrastructureHealthResponse,
  InfrastructureMutationResponse,
  InfrastructureTestResult,
  StorageProviderPayload,
  StorageProviderResource,
} from '@/types/infrastructure'

/**
 * Platform Owner infrastructure integrations.
 *
 * Every path lives under `/platform/infrastructure`; the shared HTTP client
 * already prefixes `/api/v1`. Secrets are only ever written through these
 * calls — the read models contain hints, never values.
 */

const EMAIL = `${INFRASTRUCTURE_API_BASE}${INFRASTRUCTURE_ENDPOINTS.email}`
const STORAGE = `${INFRASTRUCTURE_API_BASE}${INFRASTRUCTURE_ENDPOINTS.storage}`

/* ------------------------------------------------------------------ catalogue */

export function fetchInfrastructureCatalogue(): Promise<InfrastructureCatalogueResponse> {
  return api
    .get<InfrastructureCatalogueResponse>(`${INFRASTRUCTURE_API_BASE}${INFRASTRUCTURE_ENDPOINTS.catalog}`)
    .then(normaliseCatalogueResponse)
}

/* -------------------------------------------------------------- email drivers */

export function fetchEmailProviders(): Promise<EmailProviderResource[]> {
  return api
    .get<{ providers: EmailProviderResource[] }>(EMAIL)
    .then((result) => result.providers)
}

export function createEmailProvider(
  payload: EmailProviderPayload,
): Promise<InfrastructureMutationResponse<EmailProviderResource>> {
  return api.post<InfrastructureMutationResponse<EmailProviderResource>>(EMAIL, payload)
}

export function updateEmailProvider(
  id: number | string,
  payload: Partial<EmailProviderPayload>,
): Promise<InfrastructureMutationResponse<EmailProviderResource>> {
  return api.put<InfrastructureMutationResponse<EmailProviderResource>>(
    `${EMAIL}/${encodeURIComponent(String(id))}`,
    payload,
  )
}

export function deleteEmailProvider(id: number | string): Promise<{ message: string }> {
  return api.delete<{ message: string }>(`${EMAIL}/${encodeURIComponent(String(id))}`)
}

export function toggleEmailProvider(
  id: number | string,
  enabled: boolean,
): Promise<InfrastructureMutationResponse<EmailProviderResource>> {
  return api.post<InfrastructureMutationResponse<EmailProviderResource>>(
    `${EMAIL}/${encodeURIComponent(String(id))}/toggle`,
    { enabled },
  )
}

export function makeEmailProviderDefault(
  id: number | string,
): Promise<InfrastructureMutationResponse<EmailProviderResource>> {
  return api.post<InfrastructureMutationResponse<EmailProviderResource>>(
    `${EMAIL}/${encodeURIComponent(String(id))}/default`,
  )
}

export function testEmailProvider(
  id: number | string,
): Promise<InfrastructureTestResult> {
  return api
    .post<{ message: string; result: InfrastructureTestResult }>(
      `${EMAIL}/${encodeURIComponent(String(id))}/test`,
    )
    .then((result) => result.result)
}

export function sendEmailProviderTest(
  id: number | string,
  recipient: string,
): Promise<InfrastructureTestResult> {
  return api
    .post<{ message: string; result: InfrastructureTestResult }>(
      `${EMAIL}/${encodeURIComponent(String(id))}/test-email`,
      { recipient },
    )
    .then((result) => result.result)
}

/* ------------------------------------------------------------ storage drivers */

export function fetchStorageProviders(): Promise<StorageProviderResource[]> {
  return api
    .get<{ providers: StorageProviderResource[] }>(STORAGE)
    .then((result) => result.providers)
}

export function createStorageProvider(
  payload: StorageProviderPayload,
): Promise<InfrastructureMutationResponse<StorageProviderResource>> {
  return api.post<InfrastructureMutationResponse<StorageProviderResource>>(STORAGE, payload)
}

export function updateStorageProvider(
  id: number | string,
  payload: Partial<StorageProviderPayload>,
): Promise<InfrastructureMutationResponse<StorageProviderResource>> {
  return api.put<InfrastructureMutationResponse<StorageProviderResource>>(
    `${STORAGE}/${encodeURIComponent(String(id))}`,
    payload,
  )
}

export function deleteStorageProvider(id: number | string): Promise<{ message: string }> {
  return api.delete<{ message: string }>(`${STORAGE}/${encodeURIComponent(String(id))}`)
}

export function toggleStorageProvider(
  id: number | string,
  enabled: boolean,
): Promise<InfrastructureMutationResponse<StorageProviderResource>> {
  return api.post<InfrastructureMutationResponse<StorageProviderResource>>(
    `${STORAGE}/${encodeURIComponent(String(id))}/toggle`,
    { enabled },
  )
}

export function makeStorageProviderDefault(
  id: number | string,
): Promise<InfrastructureMutationResponse<StorageProviderResource>> {
  return api.post<InfrastructureMutationResponse<StorageProviderResource>>(
    `${STORAGE}/${encodeURIComponent(String(id))}/default`,
  )
}

export function testStorageProvider(
  id: number | string,
): Promise<InfrastructureTestResult> {
  return api
    .post<{ message: string; result: InfrastructureTestResult }>(
      `${STORAGE}/${encodeURIComponent(String(id))}/test`,
    )
    .then((result) => result.result)
}

/* ------------------------------------------------------------ health & trail */

export function fetchInfrastructureHealth(): Promise<InfrastructureHealthResponse> {
  return api.get<InfrastructureHealthResponse>(
    `${INFRASTRUCTURE_API_BASE}${INFRASTRUCTURE_ENDPOINTS.health}`,
  )
}

export function fetchInfrastructureHistory(limit = 50): Promise<InfrastructureHistoryResponse> {
  return api.get<InfrastructureHistoryResponse>(
    `${INFRASTRUCTURE_API_BASE}${INFRASTRUCTURE_ENDPOINTS.history}`,
    { limit },
  )
}
