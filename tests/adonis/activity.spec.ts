import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import * as lexicon from '#lexicons/index'
import activityService from '#services/activity_service'
import { signIn } from './helpers.ts'

test.group('activity / GET /activity/:collection/:rkey', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should send a page for a missing record', async function ({ client }) {
    const { user } = await signIn()
    const response = await client.get('/activity/app.bsky.feed.like/a').loginAs(user).redirects(0)

    response.assertStatus(404)
    response.assertTextIncludes('<')
  })

  test('should show recommended articles', async function ({ client }) {
    const { did, repo, user } = await signIn()
    const { uri } = await repo.create(lexicon.site.standard.document.main, {
      publishedAt: '2026-01-01T00:00:00.000Z',
      site: 'https://a.com',
      textContent: 'c',
      title: 'Alpha',
    })
    const recommend = await repo.create(lexicon.site.standard.graph.recommend.main, {
      createdAt: '2026-01-01T00:00:00.000Z',
      document: uri,
    })
    await activityService.backfill(did)
    const rkey = recommend.uri.split('/').at(-1)
    const response = await client
      .get(`/activity/site.standard.graph.recommend/${rkey}`)
      .loginAs(user)

    response.assertStatus(200)
    response.assertTextIncludes('Alpha')
  })

  test('should show publications of subscriptions', async function ({ client }) {
    const { did, repo, user } = await signIn()
    const { uri } = await repo.create(lexicon.site.standard.publication.main, {
      name: 'Bravo',
      url: 'https://a.com',
    })
    const subscription = await repo.create(lexicon.site.standard.graph.subscription.main, {
      publication: uri,
    })
    await activityService.backfill(did)
    const rkey = subscription.uri.split('/').at(-1)
    const response = await client
      .get(`/activity/site.standard.graph.subscription/${rkey}`)
      .loginAs(user)

    response.assertStatus(200)
    response.assertTextIncludes('Bravo')
  })

  test('should limit viewing details by person', async function ({ client }) {
    const { user } = await signIn()
    // Not found, as there are no records, which needs no network.
    for (let index = 0; index < 60; index++) await request()
    const response = await request()

    response.assertStatus(429)

    function request() {
      return client.get('/activity/app.bsky.feed.post/a').loginAs(user).redirects(0)
    }
  })
})
