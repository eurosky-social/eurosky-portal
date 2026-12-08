import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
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
