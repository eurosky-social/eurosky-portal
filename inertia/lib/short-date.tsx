import { type ReactNode, useSyncExternalStore } from 'react'
import { formatDate, formatShortDate, parseDate } from '~/utils/date'
import { useT } from '~/lib/i18n'

/**
 * Short date, like mail apps (such as `16:38` or `23 okt`),
 * with the full date in `title`.
 *
 * Formatted in UTC on the server and while hydrating,
 * then in the time zone of the browser.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function ShortDate({ value }: { value: string | null | undefined }): ReactNode {
  const { locale } = useT()
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  )
  const date = parseDate(value)
  if (!date) return
  const timeZone = hydrated ? undefined : 'UTC'

  return (
    <time dateTime={date.toISOString()} title={formatDate(date, locale, timeZone)}>
      {formatShortDate(date, locale, new Date(), timeZone)}
    </time>
  )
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
