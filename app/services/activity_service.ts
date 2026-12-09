import logger from '@adonisjs/core/services/logger'
import { type AtUriString, type Client, type DidString, XrpcResponseError } from '@atproto/lex'
import * as lexicon from '#lexicons/index'
import {
  type Activity,
  type SupportedCollection,
  isSupportedCollection,
  supportedCollections,
  toPreview,
  toValue,
} from '#utils/activity'
import { localPdsClient } from '#utils/pds'
import { decodeToken, encodeToken } from '#utils/token'
import { type ActivityTab, activityPageSize, collectionKinds } from '#shared/activity'

/**
 * Activity.
 */
export type ActivityRow = {
  /**
   * Content identifier.
   */
  cid: string

  /**
   * Collection.
   */
  collection: SupportedCollection

  /**
   * Date.
   */
  createdAt: string | undefined

  /**
   * Status.
   */
  status: string | undefined

  /**
   * Preview.
   */
  text: string | undefined

  /**
   * URI.
   */
  uri: string
}

/**
 * Result.
 */
export type GetRecordsResult = {
  /**
   * Page of activity.
   */
  activities: Array<ActivityRow>

  /**
   * Tab.
   */
  kind: ActivityTab

  /**
   * Cursor of the next page, if any;
   * `null` instead of `undefined`, which Inertia would leave out of partial
   * reloads, keeping the old value.
   */
  next: string | null
}

/**
 * Configuration for {@linkcode ActivityService.getRecords}.
 */
interface GetRecordsOptions {
  /**
   * Cursor of the previous page.
   */
  after?: string | undefined

  /**
   * DID.
   */
  did: DidString

  /**
   * Tab (default: `'all'`).
   */
  kind?: ActivityTab | undefined

  /**
   * Records per page (default: `activityPageSize`).
   */
  limit?: number | undefined
}

/**
 * Position in each collection: the `listRecords` cursor to continue from,
 * `undefined` to start at the newest,
 * or `null` when there is nothing more.
 */
type Positions = Partial<Record<SupportedCollection, string | null>>

/**
 * Record of a collection, with its ordering key.
 */
interface Candidate {
  /**
   * Row.
   */
  row: ActivityRow

  /**
   * Record key, the cursor to continue after it.
   */
  rkey: string

  /**
   * Whether it matches its lexicon;
   * invalid records are skipped but still move the cursor.
   */
  valid: boolean
}

/**
 * Read the activity of people from their repos on the colocated PDS,
 * live: nothing is stored.
 */
export class ActivityService {
  /**
   * Return activity, newest first.
   *
   * Every collection is listed from the PDS (newest first, by record key)
   * and merged by date;
   * the cursor keeps where each collection is at.
   *
   * @param options
   *   Configuration (required).
   * @returns
   *   Promise that resolves to records.
   */
  async getRecords(options: GetRecordsOptions): Promise<GetRecordsResult> {
    const { after, did, kind = 'all', limit = activityPageSize } = options
    const { client } = localPdsClient()
    const collections = after ? [] : await this.#collections(client, did)
    const positions: Positions = after
      ? decodePositions(after)
      : Object.fromEntries(collections.map((collection) => [collection, undefined]))
    const wanted = Object.entries(positions).flatMap(([collection, cursor]) =>
      isSupportedCollection(collection) &&
      cursor !== null &&
      (kind === 'all' || collectionKinds[collection] === kind)
        ? [{ collection, cursor }]
        : []
    )

    const lists = await Promise.all(
      wanted.map(async ({ collection, cursor }) => ({
        collection,
        ...(await this.#list(client, did, collection, cursor, limit)),
      }))
    )

    const candidates = lists.flatMap((list) => list.candidates)
    candidates.sort(compareCandidates)
    const page = candidates.slice(0, limit)
    const taken = new Set(page)
    const next: Positions = {}

    for (const list of lists) {
      const { collection } = list
      const last = list.candidates.findLast((candidate) => taken.has(candidate))
      const allTaken = list.candidates.every((candidate) => taken.has(candidate))
      next[collection] = allTaken && list.done ? null : last ? last.rkey : positions[collection]
    }

    return {
      activities: page.flatMap((candidate) => (candidate.valid ? [candidate.row] : [])),
      kind,
      next: Object.values(next).some((value) => value !== null) ? encodePositions(next) : null,
    }
  }

  /**
   * Get a record.
   *
   * @param did
   *   DID.
   * @param collection
   *   NSID.
   * @param rkey
   *   Record key.
   * @returns
   *   Promise that resolves to the record value and the (public) URL of the
   *   PDS, or `undefined` when not found or invalid.
   */
  async getRecord(
    did: DidString,
    collection: SupportedCollection,
    rkey: string
  ): Promise<{ pds: string; uri: AtUriString; value: Activity } | undefined> {
    const uri: AtUriString = `at://${did}/${collection}/${rkey}`
    const { client, pds } = localPdsClient()

    try {
      const response = await client.getRecord(collection, rkey, {
        repo: did,
        signal: AbortSignal.timeout(10_000),
      })
      const value = toValue(collection, response.body.value)
      return value ? { pds, uri, value } : undefined
    } catch (err) {
      if (!(err instanceof XrpcResponseError && err.error === 'RecordNotFound')) {
        logger.warn({ collection, did, err, rkey }, 'activity: cannot fetch record')
      }
    }
  }

  /**
   * Get supported collections in a repo.
   *
   * @param client
   *   Client for the PDS.
   * @param did
   *   DID.
   * @returns
   *   Collections;
   *   none when the repo is not available (deactivated, taken down, or gone).
   */
  async #collections(client: Client, did: DidString): Promise<Array<SupportedCollection>> {
    try {
      const response = await client.xrpc(lexicon.com.atproto.repo.describeRepo.main, {
        params: { repo: did },
        signal: AbortSignal.timeout(5000),
      })
      return response.body.collections.filter(isSupportedCollection)
    } catch (err: unknown) {
      if (
        err instanceof XrpcResponseError &&
        (err.error === 'RepoDeactivated' ||
          err.error === 'RepoNotFound' ||
          err.error === 'RepoTakendown')
      ) {
        logger.info({ did, err }, 'activity: repo unavailable')
        return []
      }

      throw err
    }
  }

  /**
   * List a page of a collection.
   *
   * @param client
   *   Client for the PDS.
   * @param did
   *   DID.
   * @param collection
   *   NSID.
   * @param cursor
   *   Cursor, if any.
   * @param limit
   *   Records.
   * @returns
   *   Records that match their lexicon, and whether this is the end.
   */
  async #list(
    client: Client,
    did: DidString,
    collection: SupportedCollection,
    cursor: string | undefined,
    limit: number
  ): Promise<{ candidates: Array<Candidate>; done: boolean }> {
    const result = await client.listRecords(collection, {
      cursor,
      limit,
      repo: did,
      signal: AbortSignal.timeout(10_000),
    })
    const prefix = `at://${did}/${collection}/`
    const candidates: Array<Candidate> = []

    for (const { cid, uri, value } of result.body.records) {
      const rkey = uri.startsWith(prefix) ? uri.slice(prefix.length) : undefined
      // Shouldn’t happen, just to be safe.
      if (!rkey || rkey.includes('/')) continue
      const activity = toValue(collection, value)
      const preview = activity ? toPreview(activity) : undefined

      candidates.push({
        // Kept even when invalid, so the cursor moves past it.
        row: {
          cid,
          collection,
          createdAt: preview?.createdAt?.toISO() ?? undefined,
          status: preview?.status ?? undefined,
          text: preview?.text ?? undefined,
          uri,
        },
        rkey,
        valid: activity !== undefined,
      })

      if (!activity) {
        logger.debug({ collection, uri }, 'activity: record does not match its lexicon')
      }
    }

    return {
      candidates,
      done: result.body.records.length < limit || !result.body.cursor,
    }
  }
}

export default new ActivityService()

/**
 * Order newest first, records without date last.
 *
 * @param a
 *   Candidate.
 * @param b
 *   Other candidate.
 * @returns
 *   Order.
 */
function compareCandidates(a: Candidate, b: Candidate): number {
  const left = a.row.createdAt
  const right = b.row.createdAt
  if (left !== right) {
    if (left === undefined) return 1
    if (right === undefined) return -1
    return left < right ? 1 : -1
  }

  return a.row.uri < b.row.uri ? 1 : a.row.uri > b.row.uri ? -1 : 0
}

/**
 * @param value
 *   Positions, as encoded.
 * @returns
 *   Positions, only valid ones.
 */
function decodePositions(value: string): Positions {
  const positions: Positions = {}
  for (const [collection, cursor] of Object.entries(decodeToken(value) ?? {})) {
    if (!supportedCollections.includes(collection as SupportedCollection)) continue
    if (cursor !== null && typeof cursor !== 'string') continue
    positions[collection as SupportedCollection] = cursor === '' ? undefined : cursor
  }

  return positions
}

/**
 * @param positions
 *   Positions.
 * @returns
 *   Encoded positions.
 */
function encodePositions(positions: Positions): string {
  // `undefined` (start) is kept as an empty string: JSON drops `undefined`.
  return encodeToken(
    Object.fromEntries(
      Object.entries(positions).map(([collection, cursor]) => [
        collection,
        cursor === undefined ? '' : cursor,
      ])
    )
  )
}
