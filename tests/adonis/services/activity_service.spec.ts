import testUtils from '@adonisjs/core/services/test_utils'
import { AtUri } from '@atproto/syntax'
import { test } from '@japa/runner'
import * as lexicon from '#lexicons/index'
import activityService from '#services/activity_service'
import { getAccount, pdsUrl } from '../../pds.ts'
import { signIn } from '../helpers.ts'

test.group('services / activity / getRecords', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should be empty for an empty repo', async function ({ assert }) {
    const { did } = await signIn()
    const result = await activityService.getRecords({ did })

    assert.deepEqual(result, { activities: [], kind: 'all', next: null })
  })

  test('should merge collections newest first', async function ({ assert }) {
    const { did, repo } = await signIn()
    const post = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    await repo.create(lexicon.app.bsky.feed.like.main, {
      createdAt: '2026-01-02T00:00:00.000Z',
      subject: { cid: post.cid, uri: post.uri },
    })
    await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-03T00:00:00.000Z',
      reply: { parent: { cid: post.cid, uri: post.uri }, root: { cid: post.cid, uri: post.uri } },
      text: 'b',
    })
    const result = await activityService.getRecords({ did })

    assert.deepEqual(
      result.activities.map((row) => [row.collection, row.createdAt, row.status, row.text]),
      [
        ['app.bsky.feed.post', '2026-01-03T00:00:00.000Z', 'reply', 'b'],
        ['app.bsky.feed.like', '2026-01-02T00:00:00.000Z', undefined, undefined],
        ['app.bsky.feed.post', '2026-01-01T00:00:00.000Z', undefined, 'a'],
      ]
    )
    assert.isNull(result.next)
  })

  test('should filter by kind', async function ({ assert }) {
    const { did, repo } = await signIn()
    const post = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    await repo.create(lexicon.app.bsky.feed.like.main, {
      createdAt: '2026-01-02T00:00:00.000Z',
      subject: { cid: post.cid, uri: post.uri },
    })
    const result = await activityService.getRecords({ did, kind: 'like' })

    assert.equal(result.kind, 'like')
    assert.deepEqual(
      result.activities.map((row) => row.collection),
      ['app.bsky.feed.like']
    )
  })

  test('should page through every collection', async function ({ assert }) {
    const { did, repo } = await signIn()
    let post = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    const expected = [post.uri]

    for (let day = 2; day < 10; day++) {
      const createdAt = `2026-01-0${day}T00:00:00.000Z` as const

      if (day % 3 === 0) {
        // The PDS keeps one like per post.
        const like = await repo.create(lexicon.app.bsky.feed.like.main, {
          createdAt,
          subject: { cid: post.cid, uri: post.uri },
        })
        expected.unshift(like.uri)
      } else {
        post = await repo.create(lexicon.app.bsky.feed.post.main, { createdAt, text: String(day) })
        expected.unshift(post.uri)
      }
    }

    const seen: Array<string> = []
    let after: string | undefined

    do {
      const result = await activityService.getRecords({ after, did, limit: 2 })
      assert.isAtMost(result.activities.length, 2)
      seen.push(...result.activities.map((row) => row.uri))
      after = result.next ?? undefined
    } while (after)

    assert.deepEqual(seen, expected)
  })

  test('should skip records that do not match their lexicon', async function ({ assert }) {
    const { did } = await signIn()
    const response = await fetch(new URL('/xrpc/com.atproto.repo.createRecord', pdsUrl()), {
      body: JSON.stringify({
        collection: 'fyi.atstore.listing.favorite',
        record: { $type: 'fyi.atstore.listing.favorite', subject: 1 },
        repo: did,
        validate: false,
      }),
      headers: {
        'authorization': 'Bearer ' + getAccount(did).accessJwt,
        'content-type': 'application/json',
      },
      method: 'POST',
    })
    assert.isTrue(response.ok)
    const result = await activityService.getRecords({ did })

    assert.deepEqual(result.activities, [])
  })

  test('should ignore invalid cursors', async function ({ assert }) {
    const { did } = await signIn()
    const result = await activityService.getRecords({ after: 'nope', did })

    assert.deepEqual(result, { activities: [], kind: 'all', next: null })
  })
})

test.group('services / activity / getRecord', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should get a record from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    const result = await activityService.getRecord(did, 'app.bsky.feed.post', new AtUri(uri).rkey)

    assert.equal(result?.pds, pdsUrl())
    assert.equal(result?.uri, uri)
    assert.containSubset(result?.value, { text: 'a' })
  })

  test('should be `undefined` for records deleted from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    const { rkey } = new AtUri(uri)
    await repo.delete(lexicon.app.bsky.feed.post.main, { rkey })
    const result = await activityService.getRecord(did, 'app.bsky.feed.post', rkey)

    assert.isUndefined(result)
  })
})
