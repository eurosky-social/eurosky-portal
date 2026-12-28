import assert from 'node:assert/strict'
import test from 'node:test'
import { jsonToLex } from '@atproto/lex'
import { h } from 'hastscript'
import * as lexicon from '#lexicons/index'
import ActivityTransformer from '#transformers/activity_transformer'

// Raw (`bafkrei`), then all-zero SHA-256 hash.
const cid = `bafkrei${'a'.repeat(52)}`
const createdAt = '2026-01-01T00:00:00.000Z'
const iso = '2026-01-01T00:00:00.000+00:00'
const context = {
  did: 'did:web:a.com',
  pds: 'https://b.com',
  uri: 'at://did:web:a.com/c.d.e/f',
} as const
const subject = { cid, uri: 'at://did:web:g.com/app.bsky.feed.post/h' } as const
const document = {
  $type: 'site.standard.document',
  publishedAt: createdAt,
  site: 'https://g.com',
  title: 'h',
} as const

test('ActivityTransformer', function () {
  test('should open the subject of likes', function () {
    const like = { $type: 'app.bsky.feed.like', createdAt, subject } as const
    const result = new ActivityTransformer(like, context).toObject()

    assert.deepEqual(result, {
      $type: 'app.bsky.feed.like',
      createdAt: iso,
      openUri: subject.uri,
    })
  })

  test('should open the subject of reposts', function () {
    const repost = { $type: 'app.bsky.feed.repost', createdAt, subject } as const
    const result = new ActivityTransformer(repost, context).toObject()

    assert.deepEqual(result, {
      $type: 'app.bsky.feed.repost',
      createdAt: iso,
      openUri: subject.uri,
    })
  })

  test('should open the event of RSVPs, with their status', function () {
    const event = { cid, uri: 'at://did:web:g.com/community.lexicon.calendar.event/h' } as const
    const rsvp = {
      $type: 'community.lexicon.calendar.rsvp',
      status: 'community.lexicon.calendar.rsvp#interested',
      subject: event,
    } as const
    const result = new ActivityTransformer(rsvp, context).toObject()

    assert.deepEqual(result, {
      $type: 'community.lexicon.calendar.rsvp',
      createdAt: undefined,
      openUri: event.uri,
      status: 'interested',
    })
  })

  test('should open the document of recommends', function () {
    const uri = 'at://did:web:g.com/site.standard.document/h'
    const recommend = {
      $type: 'site.standard.graph.recommend',
      createdAt,
      document: uri,
    } as const
    const result = new ActivityTransformer(recommend, context).toObject()

    assert.deepEqual(result, {
      $type: 'site.standard.graph.recommend',
      createdAt: iso,
      openUri: uri,
    })
  })

  test('should open the publication of subscriptions', function () {
    const uri = 'at://did:web:g.com/site.standard.publication/h'
    const subscription = {
      $type: 'site.standard.graph.subscription',
      createdAt,
      publication: uri,
    } as const
    const result = new ActivityTransformer(subscription, context).toObject()

    assert.deepEqual(result, {
      $type: 'site.standard.graph.subscription',
      createdAt: iso,
      openUri: uri,
    })
  })

  test('should not have a status for RSVPs with unknown statuses', function () {
    const rsvp = {
      $type: 'community.lexicon.calendar.rsvp',
      status: 'a',
      subject: { cid, uri: 'at://did:web:g.com/community.lexicon.calendar.event/h' },
    } as const
    const result = new ActivityTransformer(rsvp, context).toObject()

    assert.deepEqual(result, {
      $type: 'community.lexicon.calendar.rsvp',
      createdAt: undefined,
      openUri: rsvp.subject.uri,
      status: undefined,
    })
  })

  test('should open the book of Bookhive books in its catalog', function () {
    const book = {
      $type: 'buzz.bookhive.book',
      authors: 'a\tb',
      createdAt,
      hiveBookUri: 'at://did:plc:enu2j5xjlqsjaylv3du4myh4/buzz.bookhive.catalogBook/bk_c',
      hiveId: 'bk_c',
      review: '<p>d<script>e</script></p>',
      stars: 7,
      status: 'buzz.bookhive.defs#finished',
      title: 'f',
    } as const
    const result = new ActivityTransformer(book, context).toObject()

    assert.deepEqual(result, {
      $type: 'buzz.bookhive.book',
      authors: ['a', 'b'],
      cover: undefined,
      createdAt: iso,
      finishedAt: undefined,
      openUri: 'at://did:plc:enu2j5xjlqsjaylv3du4myh4/buzz.bookhive.catalogBook/bk_c',
      review: [h('p', 'd')],
      stars: 7,
      startedAt: undefined,
      status: 'finished',
      title: 'f',
    })
  })

  test('should open events themselves, with their details', function () {
    const event = {
      $type: 'community.lexicon.calendar.event',
      createdAt,
      name: 'a',
    } as const
    const result = new ActivityTransformer(event, context).toObject()

    assert.deepEqual('event' in result ? [result.openUri, result.event.name] : [], [
      context.uri,
      'a',
    ])
  })

  test('should open the subject of favorites', function () {
    const favorite = {
      $type: 'fyi.atstore.listing.favorite',
      createdAt,
      subject: 'at://did:web:g.com/fyi.atstore.listing.detail/h',
    } as const
    const result = new ActivityTransformer(favorite, context).toObject()

    assert.deepEqual(result, {
      $type: 'fyi.atstore.listing.favorite',
      createdAt: iso,
      openUri: favorite.subject,
    })
  })

  test('should open starred repositories', function () {
    const star = {
      $type: 'org.tangled.feed.star',
      createdAt,
      subject: { $type: 'org.tangled.feed.star#repo', identity: 'did:web:g.com' },
    } as const
    const result = new ActivityTransformer(star, context).toObject()

    assert.deepEqual(result, {
      $type: 'org.tangled.feed.star',
      createdAt: iso,
      openUri: 'at://did:web:g.com/org.tangled.repo.manifest/self',
      repo: 'did:web:g.com',
    })
  })

  test('should open other starred records', function () {
    const star = {
      $type: 'org.tangled.feed.star',
      createdAt,
      subject: { $type: 'org.tangled.feed.star#record', record: subject },
    } as const
    const result = new ActivityTransformer(star, context).toObject()

    assert.deepEqual(result, {
      $type: 'org.tangled.feed.star',
      createdAt: iso,
      openUri: subject.uri,
      repo: undefined,
    })
  })

  test('should open followed people on Tangled, from the record key', function () {
    const follow = { $type: 'org.tangled.graph.follow', createdAt } as const
    const result = new ActivityTransformer(follow, {
      ...context,
      uri: 'at://did:web:a.com/org.tangled.graph.follow/did:web:g.com',
    }).toObject()

    assert.deepEqual(result, {
      $type: 'org.tangled.graph.follow',
      createdAt: iso,
      openUri: 'at://did:web:g.com/org.tangled.actor.profile/self',
      subject: 'did:web:g.com',
    })
  })

  test('should open Tangled follows themselves w/o DID as record key', function () {
    const follow = { $type: 'org.tangled.graph.follow', createdAt } as const
    const result = new ActivityTransformer(follow, context).toObject()

    assert.deepEqual(result, {
      $type: 'org.tangled.graph.follow',
      createdAt: iso,
      openUri: context.uri,
      subject: undefined,
    })
  })

  test('should open created repositories', function () {
    const declaration = {
      $type: 'org.tangled.repo.declaration',
      createdAt,
      repo: 'did:web:g.com',
    } as const
    const result = new ActivityTransformer(declaration, context).toObject()

    assert.deepEqual(result, {
      $type: 'org.tangled.repo.declaration',
      createdAt: iso,
      openUri: 'at://did:web:g.com/org.tangled.repo.manifest/self',
      repo: 'did:web:g.com',
      slug: 'f',
    })
  })

  test('should open posts themselves, with what they reply to', function () {
    const post = {
      $type: 'app.bsky.feed.post',
      createdAt,
      reply: { parent: subject, root: subject },
      text: 'a',
    } as const
    const result = new ActivityTransformer(post, context).toObject()

    assert.deepEqual(result, {
      $type: 'app.bsky.feed.post',
      createdAt: iso,
      embed: undefined,
      lang: undefined,
      openUri: context.uri,
      replyUri: subject.uri,
      text: [{ type: 'text', value: 'a' }],
      warning: false,
    })
  })

  test('should pass the language and warning of posts', function () {
    const post = lexicon.app.bsky.feed.post.$build({
      createdAt,
      labels: lexicon.com.atproto.label.defs.selfLabels.$build({ values: [{ val: 'porn' }] }),
      langs: ['nl', 'en'],
      text: 'a',
    })
    const result = new ActivityTransformer(post, context).toObject()

    assert.ok(result.$type === 'app.bsky.feed.post')
    assert.equal(result.lang, 'nl')
    assert.equal(result.warning, true)
  })

  test('should open the subject of follows', function () {
    const follow = { $type: 'app.bsky.graph.follow', createdAt, subject: 'did:web:g.com' } as const
    const result = new ActivityTransformer(follow, context).toObject()

    assert.deepEqual(result, {
      $type: 'app.bsky.graph.follow',
      createdAt: iso,
      openUri: 'at://did:web:g.com',
      subject: 'did:web:g.com',
    })
  })

  test('should support documents with Leaflet content and a cover image', function () {
    const value = lexicon.site.standard.document.$parse(
      jsonToLex({
        ...document,
        content: {
          $type: 'pub.leaflet.content',
          pages: [
            {
              $type: 'pub.leaflet.pages.linearDocument',
              blocks: [{ block: { $type: 'pub.leaflet.blocks.text', plaintext: 'a' } }],
            },
          ],
        },
        coverImage: { $type: 'blob', mimeType: 'image/png', ref: { $link: cid }, size: 1 },
      })
    )
    const result = new ActivityTransformer(value, context).toObject()

    assert.deepEqual(result, {
      $type: 'site.standard.document',
      content: h(undefined, [h('p', 'a')]),
      contributors: undefined,
      coverImage: { cid, did: context.did, pds: context.pds },
      createdAt: iso,
      description: undefined,
      openUri: context.uri,
      path: undefined,
      publishedAt: createdAt,
      site: 'https://g.com',
      tags: undefined,
      textContent: undefined,
      title: 'h',
      updatedAt: undefined,
    })
  })

  test('should truncate long content', function () {
    const value = lexicon.site.standard.document.$parse({
      ...document,
      content: {
        $type: 'pub.leaflet.content',
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.text', plaintext: 'a'.repeat(5000) } }],
          },
        ],
      },
    })
    const result = new ActivityTransformer(value, context).toObject()
    const content = 'content' in result ? result.content : undefined

    assert.deepEqual(content, h(undefined, [h('p', 'a'.repeat(4066) + '…')]))
  })

  test('should support Offprint content', function () {
    const value = lexicon.site.standard.document.$parse({
      ...document,
      content: {
        $type: 'app.offprint.content',
        items: [{ $type: 'app.offprint.block.text', plaintext: 'a' }],
      },
    })
    const result = new ActivityTransformer(value, context).toObject()
    const content = 'content' in result ? result.content : undefined

    assert.deepEqual(content, h(undefined, [h('p', 'a')]))
  })

  test('should support pckt content', function () {
    const value = lexicon.site.standard.document.$parse({
      ...document,
      content: {
        $type: 'blog.pckt.content',
        items: [{ $type: 'blog.pckt.block.text', plaintext: 'a' }],
      },
    })
    const result = new ActivityTransformer(value, context).toObject()
    const content = 'content' in result ? result.content : undefined

    assert.deepEqual(content, h(undefined, [h('p', 'a')]))
  })

  test('should drop other content', function () {
    const value = lexicon.site.standard.document.$parse({
      ...document,
      content: { $type: 'g.h.i' },
    })
    const result = new ActivityTransformer(value, context).toObject()
    const content = 'content' in result ? result.content : undefined

    assert.equal(content, undefined)
  })
})
