import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { h } from 'hastscript'
import { test } from '@japa/runner'
import * as lexicon from '#lexicons/index'
import { EventService } from '#services/event_service'
import IdentityService from '#services/identity_service'
import { signIn } from '../helpers.ts'

test.group('EventService', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should get an event from the repo of its author', async function ({ assert }) {
    const { repo } = await signIn()
    const { uri } = await repo.create(lexicon.community.lexicon.calendar.event.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      description: 'b',
      endsAt: '2026-02-01T02:00:00.000Z',
      locations: [
        {
          $type: 'community.lexicon.location.address',
          country: 'NL',
          locality: 'c',
          name: 'd',
        },
        { $type: 'community.lexicon.location.geo', latitude: '52.1', longitude: '4.3' },
        { $type: 'community.lexicon.calendar.event#uri', uri: 'https://e.com/' },
        { $type: 'community.lexicon.calendar.event#uri', uri: 'https://h.com/' },
        { $type: 'community.lexicon.location.hthree', name: 'f', value: 'g' },
      ],
      name: 'a',
      startsAt: '2026-02-01T00:00:00.000Z',
      status: 'community.lexicon.calendar.event#postponed',
      uris: [{ name: 'h', uri: 'https://h.com/' }, { uri: 'javascript:alert(1)' }],
    })
    const result = await new EventService().getEvent(uri)

    assert.deepEqual(result, {
      description: [{ type: 'text', value: 'b' }],
      endsAt: '2026-02-01T02:00:00.000Z',
      image: undefined,
      links: [
        { text: 'h', url: 'https://h.com/' },
        { text: 'e.com', url: 'https://e.com/' },
      ],
      name: 'a',
      places: ['d, c, NL'],
      startsAt: '2026-02-01T00:00:00.000Z',
      status: 'postponed',
      timeZone: undefined,
    })
  })

  test('should use names of places without an address', async function ({ assert }) {
    const { repo } = await signIn()
    const { uri } = await repo.create(lexicon.community.lexicon.calendar.event.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      locations: [
        { $type: 'community.lexicon.location.hthree', name: 'b', value: 'c' },
        { $type: 'community.lexicon.location.fsq', fsq_place_id: 'd', name: 'e' },
      ],
      name: 'a',
    })
    const result = await new EventService().getEvent(uri)

    assert.deepEqual(result?.places, ['b', 'e'])
  })

  test('should get events from other PDSes', async function ({ assert }) {
    const { repo } = await signIn()
    const { uri } = await repo.create(lexicon.community.lexicon.calendar.event.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      name: 'a',
    })
    const identity = await app.container.make(IdentityService)
    const pdsOrigins = identity.pdsOrigins
    identity.pdsOrigins = new Set()

    try {
      const result = await new EventService().getEvent(uri)

      assert.equal(result?.name, 'a')
    } finally {
      identity.pdsOrigins = pdsOrigins
    }
  })

  test('should link facets (community extension) in descriptions', async function ({ assert }) {
    const { repo } = await signIn()
    const { uri } = await repo.create(lexicon.community.lexicon.calendar.event.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      description: 'b #c',
      // @ts-expect-error: not in the lexicon.
      facets: [
        {
          features: [{ $type: 'app.bsky.richtext.facet#tag', tag: 'c' }],
          index: { byteEnd: 4, byteStart: 2 },
        },
      ],
      name: 'a',
    })
    const result = await new EventService().getEvent(uri)

    assert.deepEqual(result?.description, [
      { type: 'text', value: 'b ' },
      h('a', { href: 'https://bsky.app/hashtag/c' }, '#c'),
    ])
  })

  test('should not get other records', async function ({ assert }) {
    const { repo } = await signIn()
    const { uri } = await repo.create(lexicon.app.bsky.feed.post.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      text: 'a',
    })
    const result = await new EventService().getEvent(uri)

    assert.isUndefined(result)
  })
})
