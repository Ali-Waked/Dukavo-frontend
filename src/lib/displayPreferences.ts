import { ref } from 'vue'

/**
 * How the person prefers dates and times to read.
 *
 * This is a presentation preference, not a source of truth: the server always
 * stores ISO timestamps. It is persisted per browser so it applies before the
 * profile request finishes, and then overwritten by the account's saved
 * preference from `/me` so a signed-in person sees the same format everywhere.
 */

export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD'
export type TimeFormat = '12h' | '24h'

export const DATE_FORMATS: readonly DateFormat[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD']
export const TIME_FORMATS: readonly TimeFormat[] = ['12h', '24h']

const DATE_KEY = 'dukavo.dateFormat'
const TIME_KEY = 'dukavo.timeFormat'

function readDateFormat(): DateFormat {
  const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(DATE_KEY)
  return DATE_FORMATS.includes(stored as DateFormat) ? (stored as DateFormat) : 'DD/MM/YYYY'
}

function readTimeFormat(): TimeFormat {
  const stored = typeof localStorage === 'undefined' ? null : localStorage.getItem(TIME_KEY)
  return TIME_FORMATS.includes(stored as TimeFormat) ? (stored as TimeFormat) : '24h'
}

export const dateFormat = ref<DateFormat>(readDateFormat())
export const timeFormat = ref<TimeFormat>(readTimeFormat())

export function setDateFormat(next: DateFormat): void {
  dateFormat.value = DATE_FORMATS.includes(next) ? next : 'DD/MM/YYYY'
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(DATE_KEY, dateFormat.value)
  }
}

export function setTimeFormat(next: TimeFormat): void {
  timeFormat.value = TIME_FORMATS.includes(next) ? next : '24h'
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(TIME_KEY, timeFormat.value)
  }
}

/** Apply the formats the account saved, ignoring anything unrecognised. */
export function applyDisplayPreferences(date: string | null | undefined, time: string | null | undefined): void {
  setDateFormat((date ?? '') as DateFormat)
  setTimeFormat((time ?? '') as TimeFormat)
}

/** The `Intl.DateTimeFormat` pieces implied by the selected date pattern. */
export function dateOrder(): 'dmy' | 'mdy' | 'ymd' {
  if (dateFormat.value === 'MM/DD/YYYY') return 'mdy'
  if (dateFormat.value === 'YYYY-MM-DD') return 'ymd'
  return 'dmy'
}

/** `true` when the selected clock reads AM/PM. */
export function usesTwelveHourClock(): boolean {
  return timeFormat.value === '12h'
}
