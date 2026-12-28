import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import {
  type AtUriString,
  type Client,
  type DidString,
  type Procedure,
  type Query,
  type XrpcResponse,
  XrpcResponseError,
} from '@atproto/lex'
import BackfillJob from '#jobs/backfill_job'
import * as lexicon from '#lexicons/index'
import Account from '#models/account'
import ActivityRecord from '#models/activity_record'
import {
  type Activity,
  type SupportedCollection,
  isSupportedCollection,
  supportedCollections,
  toPreview,
  toValue,
} from '#utils/activity'
import { pdsClient } from '#utils/pds'
import { decodeToken, encodeToken } from '#utils/token'
import { toSqlDateTime, upsert } from '#utils/database'
import {
  type ActivityKind,
  type ActivityTab,
  activityPageSize,
  collectionKinds,
  maxActivitiesPerUser,
} from '#shared/activity'

/**
 * Max `Retry-After` seconds before giving up;
 * see {@linkcode withRateLimitRetry}.
 */
const maxRetryAfterSeconds = 60

/**
 * Position in the list: the ordering key of a row,
 * so pagination survives rows being deleted.
 */
interface Position {
  /**
   * Date, as stored (`toSqlDateTime`), if any.
   */
  createdAt: string | undefined

  /**
   * URI.
   */
  uri: string
}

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
 * Ready.
 */
export type GetRecordsReadyResult = {
  /**
   * Page of activity.
   */
  activities: Array<ActivityRow>

  /**
   * Activities of each kind.
   */
  counts: Record<ActivityKind, number>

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

  /**
   * Snapshot, which pins the top of the list, if any (see `next`).
   */
  snapshot: string | null

  /**
   * State.
   */
  state: 'ready'

  /**
   * Activities in this tab.
   */
  total: number
}

/**
 * Syncing.
 */
export type GetRecordsSyncingResult = { state: 'syncing' }

/**
 * Result.
 */
export type GetRecordsResult = GetRecordsReadyResult | GetRecordsSyncingResult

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
   * Client IP.
   */
  ip: string

  /**
   * Tab (default: `'all'`).
   */
  kind?: ActivityTab | undefined

  /**
   * Records per page (default: `activityPageSize`).
   */
  limit?: number | undefined

  /**
   * Snapshot, which pins the top of the list.
   */
  snapshot?: string | undefined

  /**
   * Client user agent.
   */
  userAgent?: string | undefined
}

export class ActivityService {
  #max: number
  #pageSize: number

  /**
   * @param options
   *   Configuration, optional;
   *   smaller numbers are for tests.
   * @param options.max
   *   Activities to keep per person (default: `maxActivitiesPerUser`).
   * @param options.pageSize
   *   Records to request per page when syncing (default: `100`).
   */
  constructor(options?: { max?: number | undefined; pageSize?: number | undefined }) {
    this.#max = options?.max ?? maxActivitiesPerUser
    this.#pageSize = options?.pageSize ?? 100
  }

  /**
   * Backfill a collection in a user.
   *
   * Used for syncing existing stuff again after changes to
   * {@linkcode toPreview}.
   *
   * @param did
   *   DID.
   * @param collection
   *   NSID.
   * @returns
   *   Promise that resolves when done.
   */
  async backfillCollection(did: DidString, collection: SupportedCollection): Promise<boolean> {
    const { client } = await pdsClient(did)
    if (!(await this.#describeRepo(client, did))) return false
    await this.#syncCollection(client, did, collection, DateTime.now())
    await this.prune(did)
    return true
  }

  /**
   * Describe a repo.
   *
   * @param client
   *   Client for the PDS of the repo.
   * @param did
   *   DID.
   * @param signal
   *   Signal to stop, optional.
   * @returns
   *   Description, or `undefined` when the repo is not available
   *   (deactivated, taken down, or gone);
   *   nothing to try right now, but also not permanent.
   */
  async #describeRepo(
    client: Client,
    did: DidString,
    signal = AbortSignal.any([])
  ): Promise<XrpcResponse<typeof lexicon.com.atproto.repo.describeRepo.main>['body'] | undefined> {
    try {
      const response = await withRateLimitRetry(() =>
        client.xrpc(lexicon.com.atproto.repo.describeRepo.main, {
          params: { repo: did },
          signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
        })
      )
      return response.body
    } catch (err: unknown) {
      if (
        err instanceof XrpcResponseError &&
        (err.error === 'RepoDeactivated' ||
          err.error === 'RepoNotFound' ||
          err.error === 'RepoTakendown')
      ) {
        logger.info({ did, err }, 'activity: repo unavailable, skipping')
        return
      }

      throw err
    }
  }

  /**
   * Run a backfill; scheduled through {@linkcode dispatchBackfill}.
   *
   * @param did
   *   DID.
   * @param signal
   *   Signal to stop, optional.
   * @returns
   *   Promise that resolves when done.
   */
  async backfill(did: DidString, signal = AbortSignal.any([])): Promise<undefined> {
    const { client } = await pdsClient(did)
    const description = await this.#describeRepo(client, did, signal)
    if (!description) return

    const collections = description.collections.filter(isSupportedCollection)
    const indexedAt = DateTime.now()
    const concurrency = 5
    const errors: Array<unknown> = []

    while (collections.length > 0) {
      const batch = collections.splice(0, concurrency)
      await Promise.all(
        batch.map(async (collection) => {
          try {
            await this.#syncCollection(client, did, collection, indexedAt, signal)
          } catch (err) {
            logger.warn({ collection, did, err }, 'activity: cannot backfill collection')
            errors.push(err)
          }
        })
      )
    }

    await this.prune(did)

    // Not fully synced;
    // let caller retry (queue job backoff, next dashboard visit).
    if (errors.length > 0) {
      throw new AggregateError(
        errors,
        `Could not sync activity for \`${did}\`, failed collections: ${errors.length}`
      )
    }

    const account = await Account.findOrFail(did)
    account.lastActivitySyncAt = indexedAt
    await account.save()
  }

  /**
   * Queue a backfill job.
   *
   * @param did
   *   DID.
   * @param ip
   *   Client IP of the request that triggered the backfill.
   * @param userAgent
   *   Client user agent of the request that triggered the backfill.
   * @returns
   *   Nothing.
   */
  dispatchBackfill(did: DidString, ip: string, userAgent?: string | undefined): undefined {
    BackfillJob.dispatch({ did, ip, userAgent })
      .dedup({ id: did })
      .run()
      .catch((err: unknown) => {
        logger.warn({ did, err }, 'activity: cannot enqueue backfill')
      })
  }

  /**
   * Get rid of a user’s old stuff.
   *
   * @param did
   *   DID.
   * @returns
   *   Promise that resolves when done.
   */
  async prune(did: DidString): Promise<undefined> {
    await ActivityRecord.query()
      .where('did', did)
      .whereNotIn(
        'uri',
        ActivityRecord.query()
          .where('did', did)
          .orderByRaw('created_at DESC NULLS LAST')
          .orderBy('uri', 'desc')
          .limit(this.#max)
          .select('uri')
      )
      .delete()
  }

  /**
   * Return atproto records.
   *
   * Newest-first and anchored to a snapshot to prevent new arrivals.
   *
   * @param options
   *   Configuration (required).
   * @returns
   *   Promise that resolves to records.
   */
  async getRecords(options: GetRecordsOptions): Promise<GetRecordsResult> {
    const { after, did, ip, kind = 'all', limit = activityPageSize, userAgent } = options

    const account = await Account.findOrFail(did)

    // Not done yet.
    if (!account.lastActivitySyncAt) {
      this.dispatchBackfill(did, ip, userAgent)
      return { state: 'syncing' }
    }

    const snapshot = options.snapshot ? decodePosition(options.snapshot) : undefined
    const cursor = after ? decodePosition(after) : undefined
    const collections = supportedCollections.filter(
      (collection) => kind === 'all' || collectionKinds[collection] === kind
    )

    const baseQuery = () => {
      const query = ActivityRecord.query()
        .where('did', did)
        .whereIn('collection', [...supportedCollections])
      if (snapshot) whereAtOrAfter(query, snapshot, true)
      return query
    }
    const recordsQuery = baseQuery()
      .whereIn('collection', collections)
      .orderByRaw('created_at DESC NULLS LAST')
      .orderBy('uri', 'desc')
      // One extra to know whether there’s more.
      .limit(limit + 1)
    if (cursor) whereAtOrAfter(recordsQuery, cursor, false)

    const [countRows, rows] = await Promise.all([
      baseQuery().groupBy('collection').select('collection').count('* as count'),
      recordsQuery,
    ])

    const counts: Record<ActivityKind, number> = {
      follow: 0,
      like: 0,
      post: 0,
      repost: 0,
      review: 0,
    }
    for (const row of countRows) {
      if (isSupportedCollection(row.collection)) {
        counts[collectionKinds[row.collection]] += Number(row.$extras.count)
      }
    }

    const page = rows.slice(0, limit)
    const first = page.at(0)
    const last = page.at(-1)

    return {
      activities: page.flatMap((row) => {
        if (!isSupportedCollection(row.collection)) return []
        return {
          cid: row.cid,
          collection: row.collection,
          createdAt: row.createdAt?.toISO() ?? undefined,
          status: row.status ?? undefined,
          text: row.text ?? undefined,
          uri: row.uri,
        }
      }),
      counts,
      kind,
      next: rows.length > limit && last ? encodePosition(last) : null,
      snapshot: options.snapshot ?? (first ? encodePosition(first) : null),
      state: 'ready',
      total:
        kind === 'all'
          ? Object.values(counts).reduce((sum, count) => sum + count, 0)
          : counts[kind],
    }
  }

  /**
   * Get a record.
   *
   * Records *have* to be locally indexed but data is fetched from the live PDS
   * and not stored.
   * Records that no longer parse, or no longer exist upstream, are removed
   * from the index.
   *
   * @param did
   *   DID.
   * @param collection
   *   NSID.
   * @param rkey
   *   Record key.
   * @returns
   *   Promise that resolves to the record value and the PDS it was fetched
   *   from.
   */
  async getRecord(
    did: DidString,
    collection: SupportedCollection,
    rkey: string
  ): Promise<{ pds: string; uri: AtUriString; value: Activity } | undefined> {
    const uri: AtUriString = `at://${did}/${collection}/${rkey}`
    const row = await ActivityRecord.query().where('uri', uri).first()
    if (!row) return

    const { client, pds } = await pdsClient(did)
    let value: Activity | undefined

    try {
      const response = await client.getRecord(collection, rkey, {
        repo: did,
        signal: AbortSignal.timeout(10_000),
      })
      value = toValue(collection, response.body.value)
    } catch (err) {
      // Actually gone upstream: don’t keep stale activity around.
      if (err instanceof XrpcResponseError && err.error === 'RecordNotFound') {
        await ActivityRecord.query().where('uri', uri).delete()
      } else {
        logger.warn({ collection, did, err, rkey }, 'activity: cannot fetch record')
      }

      return
    }

    // No longer parses: don’t keep stale activity around.
    if (!value) {
      await ActivityRecord.query().where('uri', uri).delete()
      return
    }

    return { pds, uri, value }
  }

  /**
   * @param client
   *   Client.
   * @param did
   *   DID.
   * @param collection
   *   NSID.
   * @param indexedAt
   *   Timestamp.
   * @param signal
   *   Signal to stop, optional.
   * @returns
   *   Promise that resolves when done.
   */
  async #syncCollection(
    client: Client,
    did: DidString,
    collection: SupportedCollection,
    indexedAt: DateTime,
    signal = AbortSignal.any([])
  ): Promise<undefined> {
    let cursor: string | undefined
    let seen = 0

    do {
      const result = await withRateLimitRetry(() =>
        client.listRecords(collection, {
          cursor,
          limit: this.#pageSize,
          repo: did,
          signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
        })
      )

      const records = result.body.records
      if (records.length === 0) break
      seen += records.length

      const prefix = `at://${did}/${collection}/`
      const update: Array<Partial<ActivityRecord>> = []
      const remove: Array<string> = []

      for (const record of records) {
        const { cid, uri, value } = record
        const rkey = uri.startsWith(prefix) ? uri.slice(prefix.length) : undefined

        // Skip records that do not belong to the expected collection or repo.
        // Shouldn’t happen, just to be safe.
        if (!rkey || rkey.includes('/')) {
          logger.warn({ collection, did, uri }, 'activity: foreign record uri, dropping')
          continue
        }

        const activity = toValue(collection, value)
        if (activity) {
          const { createdAt, status, text } = toPreview(activity, rkey)
          update.push({ cid, collection, createdAt, did, indexedAt, rkey, status, text, uri })
        } else {
          remove.push(uri)
        }
      }

      await upsert(ActivityRecord, ['uri'], update)
      if (remove.length > 0) {
        await ActivityRecord.query().where('did', did).whereIn('uri', remove).delete()
      }

      cursor = result.body.cursor
      if (await this.#isPruned(did, update)) break
    } while (cursor && seen < this.#max)
  }

  /**
   * Check whether a page of records would be pruned:
   * when all are older than the newest kept records.
   *
   * `listRecords` gives the newest records first,
   * so the rest of the collection would be pruned too.
   *
   * @param did
   *   DID.
   * @param rows
   *   Records of a page.
   * @returns
   *   Promise that resolves to whether they would be pruned.
   */
  async #isPruned(did: DidString, rows: ReadonlyArray<Partial<ActivityRecord>>): Promise<boolean> {
    // Only the date matters, so the index on `did, created_at` covers this.
    const last = await ActivityRecord.query()
      .where('did', did)
      .orderBy('created_at', 'desc')
      .offset(this.#max - 1)
      .select('created_at')
      .first()
    const cutoff = last?.createdAt
    if (!cutoff) return false

    return rows.every((row) => !row.createdAt || row.createdAt < cutoff)
  }
}

export default new ActivityService()

/**
 * @param value
 *   Position, as encoded.
 * @returns
 *   Position, if valid.
 */
function decodePosition(value: string): Position | undefined {
  const { createdAt, uri } = decodeToken(value) ?? {}
  if (typeof uri !== 'string' || !uri) return
  return { createdAt: typeof createdAt === 'string' ? createdAt : undefined, uri }
}

/**
 * @param row
 *   Row.
 * @returns
 *   Encoded position of the row.
 */
function encodePosition(row: ActivityRecord): string {
  // As stored, so it compares with `created_at`.
  const createdAt = row.createdAt ? toSqlDateTime(row.createdAt) : undefined
  return encodeToken({ createdAt, uri: row.uri })
}

/**
 * Keep rows at or after a position, in the order of the list
 * (`created_at DESC NULLS LAST, uri DESC`).
 *
 * @param query
 *   Query.
 * @param position
 *   Position.
 * @param inclusive
 *   Whether to keep the row at the position too.
 * @returns
 *   Nothing.
 */
function whereAtOrAfter(
  query: ReturnType<typeof ActivityRecord.query>,
  position: Position,
  inclusive: boolean
): undefined {
  const compare = inclusive ? '<=' : '<'

  if (position.createdAt) {
    query.whereRaw(
      `(created_at < ? or created_at is null or (created_at = ? and uri ${compare} ?))`,
      [position.createdAt, position.createdAt, position.uri]
    )
  } else {
    query.whereNull('created_at').where('uri', compare, position.uri)
  }
}

/**
 * Retry a request if rate limited;
 * honors `Retry-After` up to a point ({@linkcode maxRetryAfterSeconds});
 * Rethrows other errors.
 *
 * @param request
 *   Attempt a request, which may throw `RateLimitExceeded` errors.
 * @returns
 *   Promise that resolves to the result of `request`.
 */
async function withRateLimitRetry<M extends Procedure | Query>(
  request: () => Promise<XrpcResponse<M>>
): Promise<XrpcResponse<M>> {
  try {
    return await request()
  } catch (err: unknown) {
    if (!(err instanceof XrpcResponseError) || err.error !== 'RateLimitExceeded') throw err

    const retryAfter = Number(err.headers.get('retry-after'))
    if (!Number.isFinite(retryAfter) || retryAfter <= 0 || retryAfter > maxRetryAfterSeconds) {
      throw err
    }

    logger.warn({ err, retryAfter }, 'activity: rate limited, waiting before retry')
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000))
    return request()
  }
}
