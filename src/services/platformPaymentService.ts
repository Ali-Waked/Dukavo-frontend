import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  PaymentWebhookEvent,
  PlatformPaymentCountry,
  PlatformPaymentMethod,
  PlatformPaymentProvider,
  PlatformPaymentProviderCountryPayload,
  PlatformPaymentProviderMethodPayload,
  PlatformPaymentProviderPayload,
  ProviderCoverage,
  ProviderMethod,
} from '@/types/payments'

/**
 * Platform payment catalogue administration.
 *
 * These endpoints control availability and documented coverage. They never
 * read a merchant connection, credential or webhook secret.
 */

export async function fetchPlatformPaymentCountries(): Promise<PlatformPaymentCountry[]> {
  const result = await api.get<{ countries: PlatformPaymentCountry[] }>('/platform/payments/countries')

  return result.countries
}

/**
 * Countries and providers are addressed by their stable `code`, not their
 * numeric id: the same code appears in the API, the seed data and provider
 * documentation, so a copied URL keeps its meaning.
 */
export function updatePlatformPaymentCountry(
  countryCode: string,
  payload: { is_active?: boolean; sort_order?: number },
): Promise<{ country: PlatformPaymentCountry }> {
  return api.patch<{ country: PlatformPaymentCountry }>(
    `/platform/payments/countries/${countryCode}`,
    payload,
  )
}

export async function fetchPlatformPaymentProviders(): Promise<PlatformPaymentProvider[]> {
  const result = await api.get<{ providers: PlatformPaymentProvider[] }>('/platform/payments/providers')

  return result.providers
}

export function createPlatformPaymentProvider(
  payload: PlatformPaymentProviderPayload,
): Promise<PlatformPaymentProvider> {
  return api.post<PlatformPaymentProvider>('/platform/payments/providers', payload)
}

export function updatePlatformPaymentProvider(
  providerCode: string,
  payload: Partial<PlatformPaymentProviderPayload>,
): Promise<PlatformPaymentProvider> {
  return api.patch<PlatformPaymentProvider>(`/platform/payments/providers/${providerCode}`, payload)
}

export function saveProviderCoverage(
  providerCode: string,
  payload: PlatformPaymentProviderCountryPayload,
): Promise<ProviderCoverage> {
  return api.post<ProviderCoverage>(`/platform/payments/providers/${providerCode}/countries`, payload)
}

export function updateProviderCoverage(
  providerCode: string,
  coverageId: number | string,
  payload: Partial<PlatformPaymentProviderCountryPayload>,
): Promise<ProviderCoverage> {
  return api.patch<ProviderCoverage>(
    `/platform/payments/providers/${providerCode}/countries/${coverageId}`,
    payload,
  )
}

export function deleteProviderCoverage(
  providerCode: string,
  coverageId: number | string,
): Promise<void> {
  return api.delete<void>(`/platform/payments/providers/${providerCode}/countries/${coverageId}`)
}

export function saveProviderMethod(
  providerCode: string,
  payload: PlatformPaymentProviderMethodPayload,
): Promise<ProviderMethod> {
  return api.post<ProviderMethod>(`/platform/payments/providers/${providerCode}/methods`, payload)
}

export function updateProviderMethod(
  providerCode: string,
  methodId: number | string,
  payload: Partial<PlatformPaymentProviderMethodPayload>,
): Promise<ProviderMethod> {
  return api.patch<ProviderMethod>(
    `/platform/payments/providers/${providerCode}/methods/${methodId}`,
    payload,
  )
}

export function deleteProviderMethod(
  providerCode: string,
  methodId: number | string,
): Promise<void> {
  return api.delete<void>(`/platform/payments/providers/${providerCode}/methods/${methodId}`)
}

export async function fetchPlatformPaymentMethods(): Promise<PlatformPaymentMethod[]> {
  const result = await api.get<{ methods: PlatformPaymentMethod[] }>('/platform/payments/methods')

  return result.methods
}

export function createPlatformPaymentMethod(payload: {
  code: string
  name: string
  name_ar?: string | null
  description?: string | null
  description_ar?: string | null
  kind: string
  is_active?: boolean
  sort_order?: number
}): Promise<PlatformPaymentMethod> {
  return api.post<PlatformPaymentMethod>('/platform/payments/methods', payload)
}

export function updatePlatformPaymentMethod(
  methodId: number | string,
  payload: Partial<{
    name: string
    name_ar: string | null
    description: string | null
    description_ar: string | null
    kind: string
    is_active: boolean
    sort_order: number
  }>,
): Promise<PlatformPaymentMethod> {
  return api.patch<PlatformPaymentMethod>(`/platform/payments/methods/${methodId}`, payload)
}

export function deletePlatformPaymentMethod(methodId: number | string): Promise<void> {
  return api.delete<void>(`/platform/payments/methods/${methodId}`)
}

export interface WebhookEventFilters {
  page?: number
  per_page?: number
  provider_id?: number
  status?: string
  payment_id?: number
  tenant_id?: number
}

export async function fetchPaymentWebhookEvents(
  filters: WebhookEventFilters = {},
): Promise<Paginated<PaymentWebhookEvent>> {
  const result = await api.get<{
    events: PaymentWebhookEvent[]
    meta: { current_page: number; per_page: number; total: number; last_page: number }
  }>('/platform/payments/webhook-events', {
    page: filters.page,
    per_page: filters.per_page,
    provider_id: filters.provider_id,
    status: filters.status,
    payment_id: filters.payment_id,
    tenant_id: filters.tenant_id,
  })

  return {
    data: result.events,
    meta: {
      current_page: result.meta.current_page,
      from: null,
      last_page: result.meta.last_page,
      links: [],
      path: '',
      per_page: result.meta.per_page,
      to: null,
      total: result.meta.total,
    },
    links: { first: null, last: null, prev: null, next: null },
  }
}

export function fetchPaymentWebhookEvent(eventId: number | string): Promise<PaymentWebhookEvent> {
  return api.get<PaymentWebhookEvent>(`/platform/payments/webhook-events/${eventId}`)
}
