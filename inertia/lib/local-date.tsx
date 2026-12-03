import { type ReactNode, useSyncExternalStore } from 'react'
import { formatDate, formatShortDate, parseDate } from '~/utils/date'
import { useT } from '~/lib/i18n'

/**
 * Configuration.
 */
interface Properties {
  /**
   * Whether to show a short date, like mail apps (such as `16:38` or `23 okt`),
   * with the full date in `title`; default: `false`.
   */
  short?: boolean | undefined

  /**
   * ISO 8601 date string.
   */
  value: string | null | undefined
}

/**
 * Date and time (such as `2 dec 2026, 16:38`).
 *
 * Formatted in UTC on the server and while hydrating,
 * then in the time zone of the browser.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function LocalDate({ short, value }: Properties): ReactNode {
  const { locale } = useT()
  const timeZone = useTimeZone()
  const date = parseDate(value)
  if (!date) return
  const full = formatDate(date, locale, timeZone)

  return (
    <time dateTime={date.toISOString()} title={short ? full : undefined}>
      {short ? formatShortDate(date, locale, new Date(), timeZone) : full}
    </time>
  )
}

/**
 * Time zone to format dates in: UTC on the server and while hydrating,
 * so both render the same, then that of the browser.
 *
 * @returns
 *   Time zone (`undefined` for the current one).
 */
export function useTimeZone(): string | undefined {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  return hydrated ? undefined : 'UTC'
}

/**
 * Nothing to subscribe to: only whether we are hydrated matters.
 *
 * @returns
 *   Unsubscribe.
 */
function subscribe(): () => undefined {
  return function (): undefined {}
}
