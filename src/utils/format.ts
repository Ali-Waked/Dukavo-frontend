import { currentLocale as appLocale } from '@/i18n'
import { dateOrder, usesTwelveHourClock } from '@/lib/displayPreferences'
import { activeCurrency, currencyMeta } from './currency'

/**
 * Presentation-only formatting.
 *
 * Every function here takes a value that already exists — the backend is the
 * only thing that decides what a number *means*. These helpers only decide how
 * it reads in the current language and currency, which is why none of them
 * performs arithmetic beyond rounding for display.
 *
 * The default currency is the active workspace's base currency, set by the auth
 * store on boot and on every workspace switch. Passing an explicit code is still
 * required for historical rows (an old order keeps the currency it was placed
 * in), but new catalogue amounts no longer fall back to a hardcoded USD.
 */

function currentLocale(): string {
  return appLocale.value
}

export function formatCurrency(
  value: number | null | undefined,
  currency = activeCurrency(),
  options: { compact?: boolean; showSymbol?: boolean; decimals?: number } = {},
): string {
  const amount = value ?? 0
  const meta = currencyMeta(currency)
  const decimals = options.decimals ?? meta.decimals

  try {
    return new Intl.NumberFormat(currentLocale(), {
      style: options.showSymbol === false ? 'decimal' : 'currency',
      currency: meta.code,
      notation: options.compact ? 'compact' : 'standard',
      maximumFractionDigits: decimals,
      minimumFractionDigits: 0,
    }).format(amount)
  } catch {
    // An unknown ISO currency code would throw; showing the raw figure beats
    // showing nothing.
    return `${amount.toFixed(decimals)} ${meta.code}`
  }
}

export function formatNumber(value: number | null | undefined, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat(currentLocale(), { maximumFractionDigits }).format(value ?? 0)
}

/** Large counts read better compressed: 12.4K rather than 12,400. */
export function formatCompact(value: number | null | undefined): string {
  return new Intl.NumberFormat(currentLocale(), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value ?? 0)
}

/**
 * A byte count as a human-readable file size (for example "24.6 MB").
 *
 * Binary units (1024) are used because that is what an Android build tool and
 * a file manager report; the unit itself is not translated, matching how
 * "MB" is written in both supported languages.
 */
export function formatBytes(value: number | null | undefined): string {
  if (value === null || value === undefined || value <= 0) {
    return '—'
  }

  const units = ['B', 'KB', 'MB', 'GB', 'TB'] as const
  let size = value
  let unitIndex = 0

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex += 1
  }

  const maximumFractionDigits = unitIndex === 0 || size >= 100 ? 0 : size >= 10 ? 1 : 2

  return `${new Intl.NumberFormat(currentLocale(), { maximumFractionDigits }).format(size)} ${units[unitIndex]}`
}

export function formatPercent(value: number | null | undefined, maximumFractionDigits = 1): string {
  return new Intl.NumberFormat(currentLocale(), {
    style: 'percent',
    maximumFractionDigits,
  }).format((value ?? 0) / 100)
}

/**
 * Signed change between two periods, as a display string.
 * Returns `null` when there is no prior period to compare against, so callers
 * can show "—" instead of a misleading 0%.
 */
export function formatChange(current: number, previous: number | null | undefined): string | null {
  if (previous === null || previous === undefined || previous === 0) {
    return null
  }

  const change = ((current - previous) / Math.abs(previous)) * 100
  const sign = change > 0 ? '+' : ''

  return `${sign}${new Intl.NumberFormat(currentLocale(), {
    maximumFractionDigits: 1,
  }).format(change)}%`
}

function toDate(iso: string | Date | null | undefined): Date | null {
  if (!iso) {
    return null
  }

  const date = iso instanceof Date ? iso : new Date(iso)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * A date in the order the person chose (day-first, month-first or ISO).
 *
 * The locale still supplies the digits, month names and separators; only the
 * order of the three parts comes from the preference. That keeps Arabic
 * numerals and month names intact while honouring an explicit format choice.
 */
export function formatDate(iso: string | Date | null | undefined): string {
  const date = toDate(iso)
  if (!date) return '—'

  const parts = new Intl.DateTimeFormat(currentLocale(), {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).formatToParts(date)

  const part = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((entry) => entry.type === type)?.value ?? ''

  const day = part('day')
  const month = part('month')
  const year = part('year')

  switch (dateOrder()) {
    case 'mdy':
      return `${month} ${day}, ${year}`
    case 'ymd':
      return `${year}-${month}-${day}`
    default:
      return `${day} ${month} ${year}`
  }
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  const date = toDate(iso)
  if (!date) return '—'

  return `${formatDate(date)}, ${formatTime(date)}`
}

export function formatTime(iso: string | Date | null | undefined): string {
  const date = toDate(iso)
  if (!date) return '—'

  return new Intl.DateTimeFormat(currentLocale(), {
    hour: '2-digit',
    minute: '2-digit',
    hour12: usesTwelveHourClock(),
  }).format(date)
}

/**
 * "3 minutes ago" / "just now".
 *
 * Uses `Intl.RelativeTimeFormat`, which is the only way to get this right in
 * Arabic — hand-rolled suffixes do not conjugate.
 */
export function formatRelative(iso: string | Date | null | undefined): string {
  const date = toDate(iso)
  if (!date) return '—'

  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const absolute = Math.abs(seconds)

  if (absolute < 45) {
    return new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' }).format(0, 'second')
  }

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['second', 60],
    ['minute', 60],
    ['hour', 24],
    ['day', 7],
    ['week', 4.345],
    ['month', 12],
    ['year', Number.POSITIVE_INFINITY],
  ]

  let value = seconds

  for (const [unit, factor] of units) {
    if (Math.abs(value) < factor) {
      return new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' }).format(
        Math.round(value),
        unit,
      )
    }

    value /= factor
  }

  return new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' }).format(
    Math.round(value),
    'year',
  )
}

/** Today in the workspace's calendar, as `YYYY-MM-DD` for `<input type="date">`. */
export function todayIso(): string {
  const now = new Date()
  const month = `${now.getMonth() + 1}`.padStart(2, '0')
  const day = `${now.getDate()}`.padStart(2, '0')

  return `${now.getFullYear()}-${month}-${day}`
}

/** First initial of each word in a name, for avatars. */
export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toLocaleUpperCase())
    .join('')
}

/**
 * Shorten a long identifier (`{8-4-4-4-12}` style references, tokens) for
 * display without losing the part a human would recognise.
 */
export function truncateMiddle(value: string, max = 24): string {
  if (value.length <= max) {
    return value
  }

  const head = Math.ceil((max - 1) / 2)
  const tail = Math.floor((max - 1) / 2)

  return `${value.slice(0, head)}…${value.slice(value.length - tail)}`
}
