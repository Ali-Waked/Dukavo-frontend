import { hasMessage, t } from '@/i18n'

/**
 * The translated label of a backend status value.
 *
 * API `*_label` fields are English-only, so Arabic pages would show raw
 * English. This looks up `status.<group>.<value>` (EN + AR keys cover every
 * backend status enum) and falls back to the server label, then to the raw
 * value, so a new backend case still renders something.
 *
 * Text only: tone and badge styling stay with `statusTone()` and `BaseBadge`.
 */
export function statusLabel(group: string, value: string | null | undefined, fallback?: string | null): string {
  if (value) {
    const key = `status.${group}.${value}`
    if (hasMessage(key)) return t(key)
  }
  return fallback ?? value ?? '—'
}
