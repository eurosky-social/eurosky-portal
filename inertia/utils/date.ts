import type { Locale } from '#shared/locale'

/**
 * Parse a date string.
 *
 * @param value
 *   Date string.
 * @returns
 *   Parsed date if valid.
 */
export function parseDate(value: string | null | undefined): Date | undefined {
  if (!value) return
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return
  return date
}

/**
 * Format a date for display.
 *
 * @param date
 *   Date to format.
 * @param locale
 *   Locale to format with.
 * @param timeZone
 *   Time zone (default: the current one).
 * @returns
 *   Human-readable date.
 */
export function formatDate(date: Date, locale: Locale, timeZone?: string | undefined): string {
  return date.toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short', timeZone })
}

/**
 * Format a date briefly, like mail apps: the time today, the day and month
 * this year, and the day, month, and year otherwise.
 *
 * @param date
 *   Date to format.
 * @param locale
 *   Locale to format with.
 * @param now
 *   Current date.
 * @param timeZone
 *   Time zone (default: the current one).
 * @returns
 *   Short date (such as `16:38` or `23 okt`).
 */
export function formatShortDate(
  date: Date,
  locale: Locale,
  now: Date,
  timeZone?: string | undefined
): string {
  const day: Intl.DateTimeFormatOptions = { timeZone }
  const year: Intl.DateTimeFormatOptions = { timeZone, year: 'numeric' }

  if (date.toLocaleDateString(locale, day) === now.toLocaleDateString(locale, day)) {
    return date.toLocaleTimeString(locale, { timeStyle: 'short', timeZone })
  }

  const thisYear = date.toLocaleDateString(locale, year) === now.toLocaleDateString(locale, year)
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    timeZone,
    year: thisYear ? undefined : 'numeric',
  })
}
