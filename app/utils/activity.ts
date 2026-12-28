import { parse as parseTid, validate as isTid } from '@atcute/tid'
import { DateTime } from 'luxon'
import type { NsidString } from '@atproto/lex'
import * as lexicon from '#lexicons/index'

/**
 * Typed supported records.
 */
export type Activity =
  | lexicon.app.bsky.feed.like.Main
  | lexicon.app.bsky.feed.post.Main
  | lexicon.app.bsky.feed.repost.Main
  | lexicon.app.bsky.graph.follow.Main
  | lexicon.buzz.bookhive.book.Main
  | lexicon.community.lexicon.calendar.event.Main
  | lexicon.community.lexicon.calendar.rsvp.Main
  | lexicon.fyi.atstore.listing.favorite.Main
  | lexicon.org.tangled.feed.star.Main
  | lexicon.org.tangled.graph.follow.Main
  | lexicon.org.tangled.repo.declaration.Main
  | lexicon.site.standard.document.Main
  | lexicon.site.standard.graph.recommend.Main
  | lexicon.site.standard.graph.subscription.Main

/**
 * Preview of a record.
 */
interface Preview {
  /**
   * Valid date.
   */
  createdAt: DateTime<true> | undefined

  /**
   * Status.
   */
  status?: string | undefined

  /**
   * Preview text.
   */
  text: string | undefined
}

/**
 * Supported collection.
 */
export type SupportedCollection = (typeof supportedCollections)[number]

/**
 * @param value
 *   Value.
 * @returns
 *   Whether `value` is a known collection.
 */
export function isSupportedCollection(value: unknown): value is SupportedCollection {
  const list = supportedCollections as ReadonlyArray<unknown>
  return list.includes(value)
}

/**
 * Supported collections.
 */
export const supportedCollections = [
  'app.bsky.feed.like',
  'app.bsky.feed.post',
  'app.bsky.feed.repost',
  'app.bsky.graph.follow',
  'buzz.bookhive.book',
  'community.lexicon.calendar.event',
  'community.lexicon.calendar.rsvp',
  'fyi.atstore.listing.favorite',
  'org.tangled.feed.star',
  'org.tangled.graph.follow',
  'org.tangled.repo.declaration',
  'site.standard.document',
  'site.standard.graph.recommend',
  'site.standard.graph.subscription',
] as const satisfies ReadonlyArray<NsidString>

/**
 * @param value
 *   Value.
 * @returns
 *   Date if valid.
 */
function toDate(value: string): DateTime<true> | undefined {
  const date = DateTime.fromISO(value)
  return date.isValid ? date : undefined
}

/**
 * @param rkey
 *   Record key.
 * @returns
 *   Date if `rkey` is a TID.
 */
function fromTid(rkey: string | undefined): DateTime<true> | undefined {
  if (!rkey || !isTid(rkey)) return
  const date = DateTime.fromMillis(parseTid(rkey).timestamp / 1000)
  return date.isValid ? date : undefined
}

/**
 * Normalize fields.
 *
 * Note: when you update this function (and push the changes),
 * it is important to run the `portal:resync-collection` commands
 * so that already-indexed rows pick up the changes.
 * Something like:
 *
 * ```sh
 * node ace portal:resync-collection app.bsky.feed.post
 * ```
 *
 * @param value
 *   Value.
 * @param rkey
 *   Record key, to date records without a date.
 * @returns
 *   Preview.
 * @throws
 *   For unknown collections.
 */
export function toPreview(value: Activity, rkey?: string): Preview {
  // Again, when changing these, run `node ace portal:resync-collection`!
  const $type = value.$type
  const createdAt = toCreatedAt(value, rkey)
  switch ($type) {
    case 'app.bsky.feed.like':
      return { createdAt, text: undefined }
    case 'app.bsky.feed.post':
      return { createdAt, status: value.reply ? 'reply' : undefined, text: value.text }
    case 'app.bsky.feed.repost':
      return { createdAt, text: undefined }
    case 'app.bsky.graph.follow':
      return { createdAt, text: undefined }
    case 'buzz.bookhive.book':
      return { createdAt, status: value.status, text: value.title }
    case 'community.lexicon.calendar.event':
      return { createdAt, text: value.name }
    case 'community.lexicon.calendar.rsvp':
      return { createdAt, status: value.status, text: undefined }
    case 'fyi.atstore.listing.favorite':
      return { createdAt, text: undefined }
    case 'org.tangled.feed.star':
      return { createdAt, text: undefined }
    case 'org.tangled.graph.follow':
      return { createdAt, text: undefined }
    case 'org.tangled.repo.declaration':
      return { createdAt, text: undefined }
    case 'site.standard.document':
      return { createdAt, text: value.title }
    case 'site.standard.graph.recommend':
      return { createdAt, text: undefined }
    case 'site.standard.graph.subscription':
      return { createdAt, text: undefined }
    default:
      throw new Error(`Unsupported collection: ${$type}`)
  }
}

/**
 * Get when someone last did something, to order activity:
 * mostly `createdAt`, but `publishedAt` for documents,
 * and the latest of adding, starting, finishing, or progress for books.
 * Subscriptions do not always have a date;
 * their record key says when they were made.
 *
 * @param value
 *   Value.
 * @param rkey
 *   Record key, to date records without a date.
 * @returns
 *   Valid date time.
 */
export function toCreatedAt(value: Activity, rkey?: string): DateTime<true> | undefined {
  // Again, when changing these, run `node ace portal:resync-collection`!
  const $type = value.$type
  switch ($type) {
    case 'app.bsky.feed.like':
      return toDate(value.createdAt)
    case 'app.bsky.feed.post':
      return toDate(value.createdAt)
    case 'app.bsky.feed.repost':
      return toDate(value.createdAt)
    case 'app.bsky.graph.follow':
      return toDate(value.createdAt)
    case 'buzz.bookhive.book': {
      const dates = [
        value.createdAt,
        value.startedAt,
        value.finishedAt,
        value.bookProgress?.updatedAt,
      ].flatMap((d) => (d ? (toDate(d) ?? []) : []))
      return dates.length > 0 ? DateTime.max(...dates) : undefined
    }
    case 'community.lexicon.calendar.event':
      return toDate(value.createdAt)
    case 'community.lexicon.calendar.rsvp':
      // Not in lexicon but common.
      return 'createdAt' in value && typeof value.createdAt === 'string'
        ? toDate(value.createdAt)
        : undefined
    case 'fyi.atstore.listing.favorite':
      return toDate(value.createdAt)
    case 'org.tangled.feed.star':
      return toDate(value.createdAt)
    case 'org.tangled.graph.follow':
      return toDate(value.createdAt)
    case 'org.tangled.repo.declaration':
      return toDate(value.createdAt)
    case 'site.standard.document':
      return toDate(value.publishedAt)
    case 'site.standard.graph.recommend':
      return toDate(value.createdAt)
    case 'site.standard.graph.subscription':
      return value.createdAt ? toDate(value.createdAt) : fromTid(rkey)
    default:
      throw new Error(`Unsupported collection: ${$type}`)
  }
}

/**
 * Validate a raw record against its own lexicon.
 *
 * @param collection
 *   NSID.
 * @param value
 *   Raw record value.
 * @returns
 *   Typed record or `undefined` for unknown collections.
 */
export function toValue(collection: NsidString, value: unknown): Activity | undefined {
  switch (collection) {
    case 'app.bsky.feed.like':
      return lexicon.app.bsky.feed.like.$ifMatches(value)
    case 'app.bsky.feed.post':
      return lexicon.app.bsky.feed.post.$ifMatches(value)
    case 'app.bsky.feed.repost':
      return lexicon.app.bsky.feed.repost.$ifMatches(value)
    case 'app.bsky.graph.follow':
      return lexicon.app.bsky.graph.follow.$ifMatches(value)
    case 'buzz.bookhive.book':
      return lexicon.buzz.bookhive.book.$ifMatches(value)
    case 'community.lexicon.calendar.event':
      return toEventRecord(value)
    case 'community.lexicon.calendar.rsvp':
      return lexicon.community.lexicon.calendar.rsvp.$ifMatches(value)
    case 'fyi.atstore.listing.favorite':
      return lexicon.fyi.atstore.listing.favorite.$ifMatches(value)
    case 'org.tangled.feed.star':
      return lexicon.org.tangled.feed.star.$ifMatches(value)
    case 'org.tangled.graph.follow':
      return lexicon.org.tangled.graph.follow.$ifMatches(value)
    case 'org.tangled.repo.declaration':
      return lexicon.org.tangled.repo.declaration.$ifMatches(value)
    case 'site.standard.document':
      return lexicon.site.standard.document.$ifMatches(value)
    case 'site.standard.graph.recommend':
      return lexicon.site.standard.graph.recommend.$ifMatches(value)
    case 'site.standard.graph.subscription':
      return lexicon.site.standard.graph.subscription.$ifMatches(value)
    default:
      return
  }
}

/**
 * Validate an event, dropping invalid locations as those are common.
 *
 * @param value
 *   Raw record value.
 * @returns
 *   Typed record.
 */
export function toEventRecord(
  value: unknown
): lexicon.community.lexicon.calendar.event.Main | undefined {
  const { $ifMatches, $matches } = lexicon.community.lexicon.calendar.event
  if (!value || typeof value !== 'object' || !('locations' in value)) return $ifMatches(value)
  if (!Array.isArray(value.locations)) return
  const locations = value.locations.filter((d) => $matches({ ...value, locations: [d] }))
  return $ifMatches({ ...value, locations })
}
