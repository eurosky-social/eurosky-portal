import { Link as LinkIcon, type LucideIcon, MapPin } from 'lucide-react'
import type { ReactNode } from 'react'
import type { CalendarEvent as CalendarEventData } from '#services/event_service'
import { BlobImage } from '~/components/BlobImage'
import { NewTab } from '~/components/NewTab'
import { RichText } from '~/components/RichText'
import { Badge } from '~/lib/badge'
import { Heading } from '~/lib/heading'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import { parseDate } from '~/utils/date'

const linkClassName =
  'underline decoration-ink/50 underline-offset-2 hover:decoration-ink dark:decoration-white/50 dark:hover:decoration-white'

/**
 * Render an event.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function CalendarEvent({
  event,
  summary,
}: {
  event?: CalendarEventData | undefined
  summary: ReactNode
}): ReactNode {
  const { t } = useT()

  return (
    <>
      <p className="text-sm text-neutral-900 dark:text-white">{summary}</p>
      {event ? <Event event={event} /> : <Text>{t('activity.event.unavailable')}</Text>}
    </>
  )
}

/**
 * Render an event.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function Event({ event }: { event: CalendarEventData }): ReactNode {
  const { t } = useT()
  const startsAt = parseDate(event.startsAt)

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_2fr]">
      <div className="space-y-4">
        {event.image ? (
          <BlobImage
            alt={event.image.alt ?? ''}
            blob={event.image}
            className="max-h-80 max-w-full rounded-lg outline outline-black/10 dark:outline-white/10"
          />
        ) : undefined}
        <div>
          <Heading level={2}>{event.name}</Heading>
          {event.status ? (
            <p className="mt-2">
              <Badge color={event.status === 'cancelled' ? 'red' : 'amber'}>
                {t(`activity.event.status.${event.status}`)}
              </Badge>
            </p>
          ) : undefined}
        </div>
        <ul className="space-y-3">
          {startsAt ? (
            <When end={parseDate(event.endsAt)} start={startsAt} timeZone={event.timeZone} />
          ) : undefined}
          {event.places.map((place, index) => (
            <Row icon={<Icon icon={MapPin} />} key={index}>
              {place}
            </Row>
          ))}
          {event.links.map((link) => (
            <Row icon={<Icon icon={LinkIcon} />} key={link.url}>
              <a
                className={linkClassName}
                href={link.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                {link.text}
                <NewTab icon={false} />
              </a>
            </Row>
          ))}
        </ul>
      </div>
      {event.description ? (
        <RichText
          className="text-lg/[1.7] text-neutral-500 dark:text-neutral-400"
          text={event.description}
        />
      ) : undefined}
    </div>
  )
}

/**
 * Render when an event is, like a calendar page:
 * the days, and the times on one day or the start time over several days.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function When({
  end,
  start,
  timeZone,
}: {
  end: Date | undefined
  start: Date
  timeZone: string | undefined
}): ReactNode {
  const { locale, t } = useT()
  // Without a time zone, show `UTC`, and say so.
  const zone = timeZone ?? 'UTC'
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'full', timeZone: zone })
  const time = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: zone,
    timeZoneName: timeZone ? undefined : 'short',
  })
  const until = end && end > start ? end : undefined
  const oneDay = !until || date.format(start) === date.format(until)
  const times = oneDay && until ? time.formatRange(start, until) : time.format(start)

  return (
    <Row
      icon={
        <>
          <span className="text-[0.625rem]/3 font-semibold uppercase">
            {new Intl.DateTimeFormat(locale, { month: 'short', timeZone: zone }).format(start)}
          </span>
          <span className="text-base/5 font-semibold">
            {new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: zone }).format(start)}
          </span>
        </>
      }
    >
      <time className="block font-medium" dateTime={start.toISOString()}>
        {until && !oneDay ? date.formatRange(start, until) : date.format(start)}
      </time>
      {timeZone ? t('activity.event.localTime', { time: times }) : times}
    </Row>
  )
}

/**
 * Render a row with a box on the side, like a calendar page.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function Row({ children, icon }: { children: ReactNode; icon: ReactNode }): ReactNode {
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
 * Render an icon.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function Icon({ icon: Component }: { icon: LucideIcon }): ReactNode {
  return <Component className="size-4" />
}
