import assert from 'node:assert/strict'
import test from 'node:test'
import { create as createTid } from '@atcute/tid'
import * as lexicon from '#lexicons/index'
import { isSupportedCollection, toEventRecord, toPreview, toValue } from '#utils/activity'

const createdAt = '2026-01-01T00:00:00.000Z'
const post = lexicon.app.bsky.feed.post.$parse({
  $type: 'app.bsky.feed.post',
  createdAt,
  text: 'a',
})
const like = lexicon.app.bsky.feed.like.$parse({
  $type: 'app.bsky.feed.like',
  createdAt,
  subject: {
    // Raw (`bafkrei`), with an all-zero SHA-256 hash.
    cid: `bafkrei${'a'.repeat(52)}`,
    uri: 'at://did:web:a.com/app.bsky.feed.post/b',
  },
})
const repost = lexicon.app.bsky.feed.repost.$parse({
  $type: 'app.bsky.feed.repost',
  createdAt,
  subject: like.subject,
})
const follow = lexicon.app.bsky.graph.follow.$parse({
  $type: 'app.bsky.graph.follow',
  createdAt,
  subject: 'did:web:a.com',
})
const book = lexicon.buzz.bookhive.book.$parse({
  $type: 'buzz.bookhive.book',
  authors: 'a',
  createdAt,
  hiveId: 'bk_b',
  status: 'buzz.bookhive.defs#reading',
  title: 'c',
})
const event = lexicon.community.lexicon.calendar.event.$parse({
  $type: 'community.lexicon.calendar.event',
  createdAt,
  name: 'd',
})
const favorite = lexicon.fyi.atstore.listing.favorite.$parse({
  $type: 'fyi.atstore.listing.favorite',
  createdAt,
  subject: 'at://did:web:a.com/fyi.atstore.listing.detail/b',
})
const star = lexicon.org.tangled.feed.star.$parse({
  $type: 'org.tangled.feed.star',
  createdAt,
  subject: { $type: 'org.tangled.feed.star#repo', identity: 'did:web:a.com' },
})
const tangledFollow = lexicon.org.tangled.graph.follow.$parse({
  $type: 'org.tangled.graph.follow',
  createdAt,
})
const declaration = lexicon.org.tangled.repo.declaration.$parse({
  $type: 'org.tangled.repo.declaration',
  createdAt,
  repo: 'did:web:a.com',
})
const rsvp = lexicon.community.lexicon.calendar.rsvp.$parse({
  $type: 'community.lexicon.calendar.rsvp',
  status: 'community.lexicon.calendar.rsvp#going',
  subject: { cid: like.subject.cid, uri: 'at://did:web:a.com/community.lexicon.calendar.event/b' },
})
const document = lexicon.site.standard.document.$parse({
  $type: 'site.standard.document',
  publishedAt: createdAt,
  site: 'https://a.com',
  title: 'b',
})
const recommend = lexicon.site.standard.graph.recommend.$parse({
  $type: 'site.standard.graph.recommend',
  createdAt,
  document: 'at://did:web:a.com/site.standard.document/b',
})
const subscription = lexicon.site.standard.graph.subscription.$parse({
  $type: 'site.standard.graph.subscription',
  publication: 'at://did:web:a.com/site.standard.publication/b',
})
const tid = createTid(Date.parse(createdAt) * 1000, 0)

test('isSupportedCollection', function () {
  test('should support posts', function () {
    const result = isSupportedCollection('app.bsky.feed.post')

    assert.equal(result, true)
  })

  test('should support reposts', function () {
    const result = isSupportedCollection('app.bsky.feed.repost')

    assert.equal(result, true)
  })

  test('should support RSVPs', function () {
    const result = isSupportedCollection('community.lexicon.calendar.rsvp')

    assert.equal(result, true)
  })

  test('should not support blocks', function () {
    const result = isSupportedCollection('app.bsky.graph.block')

    assert.equal(result, false)
  })

  test('should not support other things', function () {
    const result = isSupportedCollection(undefined)

    assert.equal(result, false)
  })
})

test('toPreview', function () {
  test('should not have text for likes', function () {
    const result = toPreview(like).text

    assert.equal(result, undefined)
  })

  test('should have `createdAt` for likes', function () {
    const result = toPreview(like).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should not have text for reposts', function () {
    const result = toPreview(repost).text

    assert.equal(result, undefined)
  })

  test('should have `createdAt` for reposts', function () {
    const result = toPreview(repost).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should use the status and title of books', function () {
    const result = toPreview(book)

    assert.deepEqual([result.status, result.text], ['buzz.bookhive.defs#reading', 'c'])
  })

  test('should use the last date of books', function () {
    const finishedAt = '2026-02-01T00:00:00.000Z'
    const result = toPreview({ ...book, finishedAt }).createdAt?.toMillis()

    assert.equal(result, Date.parse(finishedAt))
  })

  test('should use the name of events as text', function () {
    const result = toPreview(event).text

    assert.equal(result, 'd')
  })

  test('should not have text for favorites', function () {
    const result = toPreview(favorite).text

    assert.equal(result, undefined)
  })

  test('should not have text for stars', function () {
    const result = toPreview(star).text

    assert.equal(result, undefined)
  })

  test('should not have text for Tangled follows', function () {
    const result = toPreview(tangledFollow).text

    assert.equal(result, undefined)
  })

  test('should not have text for created repositories', function () {
    const result = toPreview(declaration).text

    assert.equal(result, undefined)
  })

  test('should use the status of RSVPs', function () {
    const result = toPreview(rsvp).status

    assert.equal(result, 'community.lexicon.calendar.rsvp#going')
  })

  test('should use `createdAt` of RSVPs, which is not in their lexicon', function () {
    const result = toPreview(
      lexicon.community.lexicon.calendar.rsvp.$parse({ ...rsvp, createdAt })
    ).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should not have `createdAt` for RSVPs without it', function () {
    const result = toPreview(rsvp).createdAt

    assert.equal(result, undefined)
  })

  test('should use `createdAt` of recommends', function () {
    const result = toPreview(recommend).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should prefer `createdAt` of subscriptions over their record key', function () {
    const result = toPreview({ ...subscription, createdAt }, createTid(0, 0)).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should date subscriptions without `createdAt` by their record key', function () {
    const result = toPreview(subscription, tid).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })

  test('should not date subscriptions without `createdAt` or TID', function () {
    const result = toPreview(subscription, 'a').createdAt

    assert.equal(result, undefined)
  })

  test('should use the text of posts', function () {
    const result = toPreview(post).text

    assert.equal(result, 'a')
  })

  test('should mark replies', function () {
    const ref = { cid: `bafkrei${'a'.repeat(52)}`, uri: 'at://did:web:a.com/app.bsky.feed.post/b' }
    const reply = lexicon.app.bsky.feed.post.$parse({ ...post, reply: { parent: ref, root: ref } })
    const result = toPreview(reply).status

    assert.equal(result, 'reply')
  })

  test('should not have text for follows', function () {
    const result = toPreview(follow).text

    assert.equal(result, undefined)
  })

  test('should use the title of documents as text', function () {
    const result = toPreview(document).text

    assert.equal(result, 'b')
  })

  test('should use `publishedAt` of documents as `createdAt`', function () {
    const result = toPreview(document).createdAt?.toMillis()

    assert.equal(result, Date.parse(createdAt))
  })
})

test('toValue', function () {
  test('should return valid records', function () {
    const result = toValue('app.bsky.feed.post', post)

    assert.deepEqual(result, post)
  })

  test('should not return invalid records', function () {
    const result = toValue('app.bsky.feed.post', { ...post, text: 1 })

    assert.equal(result, undefined)
  })

  test('should not return records of unsupported collections', function () {
    const result = toValue('app.bsky.graph.block', { $type: 'app.bsky.graph.block' })

    assert.equal(result, undefined)
  })
})

test('toEventRecord', function () {
  test('should drop invalid locations', function () {
    const result = toEventRecord({ ...event, locations: [{ name: 'a' }] })

    assert.deepEqual(result, { ...event, locations: [] })
  })

  test('should not return invalid records', function () {
    const result = toEventRecord({ ...event, locations: [], name: 1 })

    assert.equal(result, undefined)
  })
})
