import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { pdsUrl } from '../pds.ts'
import { signIn } from './helpers.ts'

test.group('account / GET /account', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should show the account and where it is hosted', async function ({ client }) {
    const { did, user } = await signIn()
    const response = await client.get('/account').loginAs(user).withInertia()

    response.assertStatus(200)
    response.assertInertiaComponent('account/show')
    response.assertInertiaPropsContains({ user: { did } })
    response.assertInertiaPropsContains({ authorizationServer: new URL(pdsUrl()).origin })
  })

  test('should need a login', async function ({ client }) {
    const response = await client.get('/account').redirects(0)
    response.assertStatus(302)
  })
})
