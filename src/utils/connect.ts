import type { BadgeTone } from '@/components/ui/badgeTones'
import type { ConnectFix } from '@/types/connect'

/**
 * Presentation helpers shared by every Connect surface.
 *
 * They exist so the same state, availability and provider can never look
 * different on the marketplace, the connection manager and the platform
 * console. No status is inferred here: tone comes from the server, and a
 * missing tone falls back to neutral rather than to green.
 */

export function connectTone(tone: string | null | undefined): BadgeTone {
  switch (tone) {
    case 'success':
    case 'warning':
    case 'danger':
    case 'info':
      return tone
    default:
      return 'neutral'
  }
}

export function availabilityTone(availability: string | null | undefined): BadgeTone {
  switch (availability) {
    case 'available':
      return 'success'
    case 'awaiting_configuration':
      return 'warning'
    case 'awaiting_provider_access':
      return 'info'
    default:
      return 'neutral'
  }
}

export function verificationTone(verification: string | null | undefined): BadgeTone {
  switch (verification) {
    case 'verified':
      return 'success'
    case 'blocked':
      return 'danger'
    default:
      return 'neutral'
  }
}

/** Pick the active language's variant, falling back to the other one. */
export function localized(
  english: string | null | undefined,
  arabic: string | null | undefined,
  arabicActive: boolean,
): string {
  return (arabicActive ? arabic || english : english || arabic) ?? ''
}

export function fixCause(fix: ConnectFix, arabicActive: boolean): string {
  return localized(fix.cause_en, fix.cause_ar, arabicActive)
}

export function fixSteps(fix: ConnectFix, arabicActive: boolean): string[] {
  return arabicActive ? fix.steps_ar : fix.steps_en
}

/**
 * Providers whose records live in a module with its own dedicated screen.
 *
 * Connect shows their real state but sends the merchant to the owning module to
 * edit them, because the provider-specific form (payment environments, storage
 * buckets) cannot be reproduced faithfully here.
 */
export function isManagedElsewhere(source: string): boolean {
  return source === 'payment' || source === 'storage'
}
