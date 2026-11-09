import { api } from '@/lib/axiosClient'

/**
 * Public marketing unsubscribe.
 *
 * The token in the email is the whole authority; no session or workspace header
 * is required. `GET` only reports what the link would do, so opening the page
 * changes nothing. `POST` is the confirmation action and the mailbox provider's
 * one-click target.
 */

export interface UnsubscribeStatus {
  valid: boolean
  already_used: boolean
  expired: boolean
  channel: string
  category: string
  email: string | null
  expires_at: string | null
}

export interface UnsubscribeResult {
  channel: string
  category: string
}

const BASE = '/unsubscribe'

export function fetchUnsubscribeStatus(token: string): Promise<UnsubscribeStatus> {
  return api.get<UnsubscribeStatus>(`${BASE}/${encodeURIComponent(token)}`)
}

export function confirmUnsubscribe(token: string): Promise<UnsubscribeResult> {
  return api.post<UnsubscribeResult>(`${BASE}/${encodeURIComponent(token)}`)
}
