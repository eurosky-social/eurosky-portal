import type { ElementContent } from 'hast'
import { sanitizeUri } from 'micromark-util-sanitize-uri'
import * as lexicon from '#lexicons/index'
import type { Jsonify } from '#shared/json'
import { type BlobLocator, type Context, toBlobLocator } from '#utils/blob'
import { toHast as bskyRichtextToHast } from '#utils/bsky_richtext'

type Event = lexicon.community.lexicon.calendar.event.Main

/**
 * Event, as shown.
 */
export type CalendarEvent = {
  /**
   * Description, with links and tags.
   */
  description: Jsonify<Array<ElementContent>> | undefined

  /**
   * End.
   */
  endsAt: string | undefined

  /**
   * Image, preferably a header.
   */
  image: (BlobLocator & { alt: string | undefined }) | undefined

  /**
   * Web pages (`http:` and `https:`), including where to attend online.
   */
  links: Array<{ text: string; url: string }>

  /**
   * Name.
   */
  name: string

  /**
   * Places, such as addresses.
   */
  places: Array<string>

  /**
   * Start.
   */
  startsAt: string | undefined

  /**
   * Status, when not as planned.
   */
  status: 'cancelled' | 'postponed' | 'rescheduled' | undefined

  /**
   * IANA time zone of the event, if given.
   */
  timeZone: string | undefined
}

const allowedProtocols = /^https?$/i

/**
 * @param event
 *   Event record.
 * @param context
 *   Author and their PDS.
 * @returns
 *   Event, as shown.
 */
export function toCalendarEvent(event: Event, context: Context): CalendarEvent {
  const media = event.media ?? []
  const image =
    media.find((d) => d.role === 'header') ??
    media.find((d) => d.role === 'thumbnail') ??
    media.at(0)
  const links: CalendarEvent['links'] = []
  const places: Array<string> = []

  for (const d of event.uris ?? []) addLink(d.uri, d.name)

  for (const d of event.locations ?? []) {
    if (lexicon.community.lexicon.location.address.$isTypeOf(d)) {
      const locality = [d.postalCode, d.locality].filter(Boolean).join(' ')
      places.push([d.name, d.street, locality, d.region, d.country].filter(Boolean).join(', '))
    } else if (lexicon.community.lexicon.calendar.event.uri.isTypeOf(d)) {
      addLink(d.uri, d.name)
    }
  }

  // Not in the lexicon, but some apps add these.
  const facets: Array<lexicon.app.bsky.richtext.facet.Main> = []
  if ('facets' in event && Array.isArray(event.facets)) {
    for (const d of event.facets) {
      const facet = lexicon.app.bsky.richtext.facet.$ifMatches(d)
      if (facet) facets.push(facet)
    }
  }
  const timeZone = 'timezone' in event ? event.timezone : undefined

  return {
    description: event.description ? bskyRichtextToHast(event.description, facets) : undefined,
    endsAt: event.endsAt,
    image: image
      ? { ...toBlobLocator(image.content, context), alt: image.alt || undefined }
      : undefined,
    links,
    name: event.name,
    places,
    startsAt: event.startsAt,
    status: toStatus(event.status),
    timeZone: typeof timeZone === 'string' && isTimeZone(timeZone) ? timeZone : undefined,
  }

  function addLink(uri: string, name: string | undefined): undefined {
    const url = sanitizeUri(uri, allowedProtocols)
    if (!url || links.some((d) => d.url === url)) return
    links.push({ text: name || url.replace(/^https?:\/\//, '').replace(/\/$/, ''), url })
  }
}

/**
 * @param value
 *   Status (example: `community.lexicon.calendar.event#cancelled`).
 * @returns
 *   Status, when not as planned.
 */
function toStatus(value: string | undefined): CalendarEvent['status'] {
  switch (value) {
    case 'community.lexicon.calendar.event#cancelled':
      return 'cancelled'
    case 'community.lexicon.calendar.event#postponed':
      return 'postponed'
    case 'community.lexicon.calendar.event#rescheduled':
      return 'rescheduled'
    default:
      return
  }
}

/**
 * @param value
 *   Value.
 * @returns
 *   Whether `value` is a time zone.
 */
function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}
