import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { loginScopes, serializeScopes } from '#utils/oauth'
import { pdsUrl } from '../pds.ts'
import { signIn } from './helpers.ts'

test.group('account / GET /account', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should show the account and where it is hosted', async function ({ client }) {
    const { did, user } = await signIn()
    const response = await client.get('/settings').loginAs(user).withInertia()

    response.assertStatus(200)
    response.assertInertiaComponent('account/show')
    response.assertInertiaPropsContains({ user: { did } })
    response.assertInertiaPropsContains({ authorizationServer: new URL(pdsUrl()).origin })
  })

  test('should show the email with `account:email`', async function ({ client }) {
    const { handle, user } = await signIn({ scope: serializeScopes(loginScopes) })
    const response = await client.get('/settings').loginAs(user).withInertia()

    // See `createAccount` in `tests/pds.ts`.
    response.assertInertiaPropsContains({
      email: handle.replace(/\.test$/, '@example.com'),
      emailStatus: 'unconfirmed',
    })
  })

  test('should not show the email without `account:email`', async function ({ assert, client }) {
    const { user } = await signIn()
    const response = await client.get('/settings').loginAs(user).withInertia()

    assert.isUndefined(response.inertiaProps?.email)
  })

  test('should need a login', async function ({ client }) {
    const response = await client.get('/settings').redirects(0)
    response.assertStatus(302)
  })
})
