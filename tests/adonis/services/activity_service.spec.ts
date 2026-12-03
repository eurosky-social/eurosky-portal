import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { AtUri } from '@atproto/syntax'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import * as lexicon from '#lexicons/index'
import Account from '#models/account'
import ActivityRecord from '#models/activity_record'
import activityService, { ActivityService } from '#services/activity_service'
import IdentityService from '#services/identity_service'
import { maxActivitiesPerUser } from '#shared/activity'
import { pdsUrl } from '../../pds.ts'
import { signIn } from '../helpers.ts'

const did = 'did:web:a.com'
const ip = '127.0.0.1'
const indexedAt = DateTime.now()
const post = {
  cid: 'b',
  collection: 'app.bsky.feed.post',
  createdAt: DateTime.fromISO('2026-01-01'),
  did,
  indexedAt,
  rkey: 'c',
  text: 'c',
  uri: `at://${did}/app.bsky.feed.post/c`,
} as const
const otherPost = {
  ...post,
  createdAt: DateTime.fromISO('2026-01-02'),
  rkey: 'd',
  text: 'd',
  uri: `at://${did}/app.bsky.feed.post/d`,
} as const
const undatedPost = {
  ...post,
  createdAt: null,
  rkey: 'e',
  text: 'e',
  uri: `at://${did}/app.bsky.feed.post/e`,
} as const
const like = {
  ...post,
  collection: 'app.bsky.feed.like',
  createdAt: DateTime.fromISO('2026-01-03'),
  rkey: 'g',
  text: null,
  uri: `at://${did}/app.bsky.feed.like/g`,
} as const
// Not a supported collection.
const block = {
  ...post,
  collection: 'app.bsky.graph.block',
  createdAt: DateTime.fromISO('2026-01-03'),
  rkey: 'f',
  text: 'f',
  uri: `at://${did}/app.bsky.graph.block/f`,
} as const

test.group('services / activity / getRecords', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should be syncing before the first backfill', async function ({ assert }) {
    await Account.create({ did })

    const result = await activityService.getRecords({ did, ip })

    assert.deepEqual(result, { state: 'syncing' })
  })

  test('should list newest first', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, otherPost])
    const result = await activityService.getRecords({ did, ip })
    const activities = 'activities' in result ? result.activities : []

    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['d', 'c']
    )
  })

  test('should list undated last', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([undatedPost, post])
    const result = await activityService.getRecords({ did, ip })
    const activities = 'activities' in result ? result.activities : []

    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['c', 'e']
    )
  })

  test('should support `limit`', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, otherPost])
    const result = await activityService.getRecords({ did, ip, limit: 1 })
    const activities = 'activities' in result ? result.activities : []

    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['d']
    )
  })

  test('should not list unsupported collections', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, block])
    const result = await activityService.getRecords({ did, ip })
    const activities = 'activities' in result ? result.activities : []

    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['c']
    )
  })

  test('should not let unsupported collections take up slots', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, block])
    const result = await activityService.getRecords({ did, ip, limit: 1 })
    const activities = 'activities' in result ? result.activities : []

    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['c']
    )
  })

  test('should not count unsupported collections in `total`', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, block])
    const result = await activityService.getRecords({ did, ip })
    const total = 'total' in result ? result.total : undefined

    assert.equal(total, 1)
  })

  test('should keep `snapshot`', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.create(post)
    const first = await activityService.getRecords({ did, ip })
    const firstSnapshot = 'snapshot' in first ? (first.snapshot ?? undefined) : undefined
    await ActivityRecord.create(otherPost)
    const result = await activityService.getRecords({ did, ip, snapshot: firstSnapshot })
    const snapshot = 'snapshot' in result ? result.snapshot : undefined

    // Snapshot is **not** a cursor, it should not change.
    assert.equal(snapshot, firstSnapshot)
  })

  test('should continue after `next`', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, otherPost, undatedPost])
    const texts: Array<string | undefined> = []
    let after: string | undefined
    let pages = 0

    do {
      const result = await activityService.getRecords({ after, did, ip, limit: 1 })
      if (result.state !== 'ready') break
      texts.push(...result.activities.map((d) => d.text))
      after = result.next ?? undefined
      pages++
    } while (after && pages < 5)

    assert.deepEqual(texts, ['d', 'c', 'e'])
    assert.equal(pages, 3)
  })

  test('should have `next` as `null` on the last page', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.create(post)
    const result = await activityService.getRecords({ did, ip })

    // Not `undefined`, which Inertia would leave out, keeping an old value.
    assert.isNull(result.state === 'ready' ? result.next : undefined)
  })

  test('should filter by kind', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, like])
    const result = await activityService.getRecords({ did, ip, kind: 'like' })

    assert.equal(result.state === 'ready' ? result.total : undefined, 1)
    assert.deepEqual(result.state === 'ready' ? result.activities.map((d) => d.uri) : [], [
      like.uri,
    ])
  })

  test('should count collections in their kind', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([
      post,
      {
        ...post,
        collection: 'site.standard.document',
        uri: `at://${did}/site.standard.document/c`,
      },
    ])
    const result = await activityService.getRecords({ did, ip, kind: 'post' })

    assert.equal(result.state === 'ready' ? result.total : undefined, 2)
  })

  test('should count each kind', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.createMany([post, otherPost, like, block])
    const result = await activityService.getRecords({ did, ip, kind: 'like' })

    assert.deepEqual(result.state === 'ready' ? result.counts : undefined, {
      follow: 0,
      like: 1,
      post: 2,
      repost: 0,
      review: 0,
    })
  })

  test('should leave out later records of the same day with `snapshot`', async function ({
    assert,
  }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.create({ ...post, createdAt: DateTime.fromISO('2026-01-01T10:00:00Z') })
    const first = await activityService.getRecords({ did, ip })
    const snapshot = first.state === 'ready' ? (first.snapshot ?? undefined) : undefined
    await ActivityRecord.create({
      ...otherPost,
      createdAt: DateTime.fromISO('2026-01-01T12:00:00Z'),
    })
    const result = await activityService.getRecords({ did, ip, snapshot })

    assert.deepEqual(result.state === 'ready' ? result.activities.map((d) => d.text) : [], ['c'])
  })

  test('should leave out later records with `snapshot`', async function ({ assert }) {
    await Account.create({ did, lastActivitySyncAt: indexedAt })
    await ActivityRecord.create(post)
    const first = await activityService.getRecords({ did, ip })
    const firstSnapshot = 'snapshot' in first ? (first.snapshot ?? undefined) : undefined
    await ActivityRecord.create(otherPost)
    const result = await activityService.getRecords({
      did,
      ip,
      snapshot: firstSnapshot,
    })
    const activities = 'activities' in result ? result.activities : []

    assert.notEqual(firstSnapshot, undefined)
    assert.deepEqual(
      activities.map(function (d) {
        return d.text
      }),
      ['c']
    )
  })
})

test.group('services / activity / prune', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should keep the max number of records', async function ({ assert }) {
    await Account.create({ did })
    await ActivityRecord.createMany(
      Array.from({ length: maxActivitiesPerUser + 2 }, function (_, index) {
        return {
          ...post,
          createdAt: DateTime.fromMillis(index * 1000),
          rkey: String(index).padStart(4, '0'),
          uri: `at://${did}/app.bsky.feed.post/${String(index).padStart(4, '0')}`,
        }
      })
    )
    await activityService.prune(did)
    const rows = await ActivityRecord.query().where('did', did)

    assert.equal(rows.length, maxActivitiesPerUser)
  })

  test('should remove the oldest records', async function ({ assert }) {
    await Account.create({ did })
    await ActivityRecord.createMany(
      Array.from({ length: maxActivitiesPerUser + 2 }, function (_, index) {
        return {
          ...post,
          createdAt: DateTime.fromMillis(index * 1000),
          rkey: String(index).padStart(4, '0'),
          uri: `at://${did}/app.bsky.feed.post/${String(index).padStart(4, '0')}`,
        }
      })
    )
    await activityService.prune(did)
    const oldest = await ActivityRecord.query().where('did', did).orderBy('rkey').first()

    assert.equal(oldest?.rkey, '0002')
  })
})

test.group('services / activity / with a PDS', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should backfill records from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    await activityService.backfill(did)
    const rows = await ActivityRecord.query().where('did', did)
    const account = await Account.findOrFail(did)

    assert.deepEqual(
      rows.map(function (row) {
        return [row.collection, row.text]
      }),
      [['app.bsky.feed.post', 'a']]
    )
    assert.isNotNull(account.lastActivitySyncAt)
  })

  test('should stop backfilling a collection once it would be pruned', async function ({ assert }) {
    const { did, repo } = await signIn()
    const service = new ActivityService({ max: 2, pageSize: 1 })
    const identity = await app.container.make(IdentityService)
    const fetch = identity.fetch
    let likePages = 0

    for (const day of [1, 2, 3]) {
      await repo.create(lexicon.app.bsky.feed.like.main, {
        createdAt: `2026-01-0${day}T00:00:00.000Z`,
        subject: {
          cid: `bafkrei${'a'.repeat(52)}`,
          uri: 'at://did:web:a.com/app.bsky.feed.post/b',
        },
      })
    }
    for (const day of [1, 2]) {
      await repo.create(lexicon.app.bsky.feed.post.main, {
        createdAt: `2026-02-0${day}T00:00:00.000Z`,
        text: 'a',
      })
    }

    identity.fetch = function (input, init) {
      const url = new URL(input instanceof Request ? input.url : input)
      if (url.searchParams.get('collection') === 'app.bsky.feed.like') likePages++
      return fetch(input, init)
    }

    try {
      await service.backfillCollection(did, 'app.bsky.feed.post')
      await service.backfillCollection(did, 'app.bsky.feed.like')
    } finally {
      identity.fetch = fetch
    }

    // The newest like is older than the 2 posts: no need for older likes.
    assert.equal(likePages, 1)
  })

  test('should skip resyncing a deactivated repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    await repo.xrpc(lexicon.com.atproto.server.deactivateAccount.main, { body: {} })

    assert.isFalse(await activityService.backfillCollection(did, 'app.bsky.feed.like'))
  })

  test('should backfill reposts from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { cid, uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    await repo.create(lexicon.app.bsky.feed.repost.main, {
      createdAt: '2026-01-02T00:00:00.000Z',
      subject: { cid, uri },
    })
    await activityService.backfill(did)
    const rows = await ActivityRecord.query().where('did', did).orderBy('collection')

    assert.deepEqual(
      rows.map(function (row) {
        return row.collection
      }),
      ['app.bsky.feed.post', 'app.bsky.feed.repost']
    )
  })

  test('should backfill Bookhive books from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    await repo.create(lexicon.buzz.bookhive.book.main, {
      authors: 'a',
      createdAt: '2026-01-01T00:00:00.000Z',
      hiveId: 'bk_b',
      title: 'c',
    })
    await activityService.backfill(did)
    const rows = await ActivityRecord.query().where('did', did)

    assert.deepEqual(
      rows.map(function (row) {
        return [row.collection, row.text]
      }),
      [['buzz.bookhive.book', 'c']]
    )
  })

  test('should backfill RSVPs from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { cid, uri } = await repo.create(lexicon.community.lexicon.calendar.event.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      name: 'a',
    })
    await repo.create(lexicon.community.lexicon.calendar.rsvp.main, {
      status: 'community.lexicon.calendar.rsvp#going',
      subject: { cid, uri },
    })
    await activityService.backfill(did)
    const rows = await ActivityRecord.query().where('did', did).orderBy('collection')

    assert.deepEqual(
      rows.map(function (row) {
        return row.collection
      }),
      ['community.lexicon.calendar.event', 'community.lexicon.calendar.rsvp']
    )
  })

  test('should stop when aborted', async function ({ assert }) {
    const { did } = await signIn()
    await assert.rejects(function () {
      return activityService.backfill(did, AbortSignal.abort())
    })
    const account = await Account.findOrFail(did)

    assert.isNull(account.lastActivitySyncAt)
  })

  test('should get a record from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    await activityService.backfill(did)
    const result = await activityService.getRecord(did, 'app.bsky.feed.post', new AtUri(uri).rkey)

    assert.equal(result?.pds, pdsUrl())
    assert.equal(result?.uri, uri)
    assert.containSubset(result?.value, { text: 'a' })
  })

  test('should drop records deleted from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    const { rkey } = new AtUri(uri)
    await activityService.backfill(did)
    await repo.delete(lexicon.app.bsky.feed.post.main, { rkey })
    const result = await activityService.getRecord(did, 'app.bsky.feed.post', rkey)
    const rows = await ActivityRecord.query().where('did', did)

    assert.isUndefined(result)
    assert.deepEqual(rows, [])
  })
})
