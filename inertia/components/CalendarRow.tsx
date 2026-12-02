import type { ReactNode } from 'react'
import { useT } from '~/lib/i18n'

/**
 * Render a row with a box on the side, like a calendar page.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function CalendarRow({
  children,
  icon,
}: {
  children: ReactNode
  icon: ReactNode
}): ReactNode {
  return (
    <li className="flex items-center gap-3 text-base/6 text-neutral-500 sm:text-sm/6 dark:text-neutral-400">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg border border-neutral-950/10 dark:border-white/10"
      >
        {icon}
      </span>
      <span className="min-w-0 break-words">{children}</span>
    </li>
  )
}

/**
 * Render the month and day of a date, for the box of a row.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function CalendarDay({
  date,
  timeZone,
}: {
  date: Date
  timeZone?: string | undefined
}): ReactNode {
  const { locale } = useT()

  return (
    <>
      <span className="text-[0.625rem]/3 font-semibold uppercase">
        {new Intl.DateTimeFormat(locale, { month: 'short', timeZone }).format(date)}
      </span>
      <span className="text-base/5 font-semibold">
        {new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone }).format(date)}
      </span>
    </>
  )
}
