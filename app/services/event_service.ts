import cache from '@adonisjs/cache/services/main'
import logger from '@adonisjs/core/services/logger'
import type { AtUriString } from '@atproto/lex'
import { isDidIdentifier, parseAtUriString } from '@atproto/syntax'
import * as lexicon from '#lexicons/index'
import { type CalendarEvent, toCalendarEvent } from '#utils/calendar_event'
import { pdsClient } from '#utils/pds'

/**
 * Read events (`community.lexicon.calendar.event`) from the PDS of their
 * authors.
 */
export class EventService {
  /**
   * Get an event with cache.
   *
   * @param uri
   *   `at://` URI.
   * @returns
   *   Event.
   */
  async getEvent(uri: AtUriString): Promise<CalendarEvent | undefined> {
    return cache.getOrSet({
      factory: (ctx) => this.#getEvent(uri).then((r) => r ?? ctx.skip()),
      grace: '10m',
      key: `calendar-event:${uri}`,
      ttl: '10m',
    })
  }

  async #getEvent(uri: AtUriString): Promise<CalendarEvent | undefined> {
    const parsed = parseAtUriString(uri)
    if (!parsed.success) return
    const { authority, collection, rkey } = parsed.value
    if (!isDidIdentifier(authority) || collection !== 'community.lexicon.calendar.event' || !rkey) {
      return
    }

    try {
      const { client, pds } = await pdsClient(authority, { allowUnknownPds: true })
      const response = await client.getRecord(collection, rkey, {
        repo: authority,
        signal: AbortSignal.timeout(2000),
      })
      const event = lexicon.community.lexicon.calendar.event.$ifMatches(response.body.value)
      if (event) return toCalendarEvent(event, { did: authority, pds })
    } catch (err) {
      // Could be removed, author deactivated, etc.
      logger.warn({ err, uri }, 'event: cannot fetch event')
    }
  }
}
