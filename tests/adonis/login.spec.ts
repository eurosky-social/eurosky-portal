import testUtils from '@adonisjs/core/services/test_utils'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'
import type { ApiResponse } from '@japa/api-client'
import Account from '#models/account'
import { AtprotoUser } from '@thisismissem/adonisjs-atproto-oauth'
import { browse, createAccount, getAccount, oauthClient } from '../pds.ts'
import { logIn, signIn } from './helpers.ts'

const i18n = i18nManager.locale(i18nManager.defaultLocale)

test.group('logging in and out', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should log in with a password, storing the handle', async function ({ assert, client }) {
    const { did, handle } = await signIn({ handle: null })
    const response = await logIn(client, did)
    const account = await Account.findOrFail(did)

    response.assertHeader('location', '/dashboard')
    assert.equal(account.handle, handle)
    assert.deepEqual(response.cookie('last_accounts')?.value, [did])
    assert.isTrue(await oauthClient().restore(did).then(Boolean))
  })

  test('should log in with an email address', async function ({ client }) {
    const { did } = await createAccount()
    const { handle, password } = getAccount(did)
    const email = handle.replace(/\.test$/, '@example.com')
    const response = await logIn(client, did, { identifier: email, password })

    response.assertHeader('location', '/dashboard')
  })

  test('should log in with a bare username or @handle', async function ({ client }) {
    const { did } = await createAccount()
    const { handle, password } = getAccount(did)
    const response = await logIn(client, did, { identifier: '@' + handle, password })

    response.assertHeader('location', '/dashboard')
  })

  test('should sign the browser in to the PDS too', async function ({ assert, client }) {
    const { did } = await createAccount()
    const response = await logIn(client, did)
    const cookies = pdsCookies(response)

    assert.isTrue(cookies.has('dev-id'))
    assert.isTrue(cookies.has('ses-id'))

    // Another app can now sign in with that browser session.
    const authorizeUrl = await oauthClient().authorize(did, { scope: 'atproto' })
    assert.isString(await consentCode(cookies, authorizeUrl, did))
  })

  test('should refuse a wrong password', async function ({ client }) {
    const { did } = await createAccount()
    const { handle } = getAccount(did)
    const response = await logIn(client, did, { identifier: handle, password: 'wrong' })

    response.assertFlashMessage('inputErrorsBag', {
      identifier: [i18n.t('oauth.invalidCredentials')],
      old_identifier: [handle],
    })
  })

  test('should refuse an unknown account', async function ({ client }) {
    const { did } = await createAccount()
    const response = await logIn(client, did, { identifier: 'nobody.test', password: 'a' })

    response.assertFlashMessage('inputErrorsBag', {
      identifier: [i18n.t('oauth.invalidCredentials')],
      old_identifier: ['nobody.test'],
    })
  })

  test('should offer migrating for handles of other hosts', async function ({ client }) {
    const { did } = await createAccount()
    const response = await logIn(client, did, { identifier: 'b.npmx.social', password: 'a' })

    response.assertFlashMessage('inputErrorsBag', {
      identifier: [i18n.t('oauth.elsewhereAccount', { handle: 'b.npmx.social', host: 'npmx' })],
      migrate: ['npmx'],
      old_identifier: ['b.npmx.social'],
    })
  })

  test('should limit logging in from one IP w/ forms', async function ({ client }) {
    const { did } = await createAccount()
    const form = { identifier: 'nobody.test', password: 'a' }
    for (let index = 0; index < 10; index++) await logIn(client, did, form)
    const response = await logIn(client, did, form)

    response.assertFlashMessage('errorMessage', { key: 'errors.E_TOO_MANY_REQUESTS' })
  })

  test('should limit logging in from one IP outside forms', async function ({ client }) {
    for (let index = 0; index < 10; index++) await request()
    const response = await request()

    response.assertStatus(429)

    function request() {
      return client
        .post('/auth/login')
        .form({ identifier: 'nobody.test', password: 'a' })
        .withCsrfToken()
        .redirects(0)
    }
  })

  test('should end the sessions on the PDS when logging out', async function ({ assert, client }) {
    const { did } = await createAccount()
    const login = await logIn(client, did)
    const cookies = pdsCookies(login)
    const user = new AtprotoUser(await oauthClient().restore(did))
    const request = client.post('/auth/logout').withCsrfToken().loginAs(user).redirects(0)
    // As is, not signed like `cookie` does.
    for (const [name, value] of cookies) request.cookiesJar[name] = { name, value }
    const response = await request

    response.assertHeader('location', '/')
    await assert.rejects(function () {
      return oauthClient().restore(did)
    })

    // That browser is no longer signed in to the account on the PDS
    // (with the cookies the PDS rotated, if any).
    for (const [name, value] of pdsCookies(response)) cookies.set(name, value)
    const authorizeUrl = await oauthClient().authorize(did, { scope: 'atproto' })
    assert.isNull(await consentCode(cookies, authorizeUrl, did).catch(() => null))
  })
})

/**
 * Agree on the PDS to an authorization request, as a browser.
 *
 * @param cookies
 *   Cookies of the browser.
 * @param authorizeUrl
 *   Authorization page.
 * @param did
 *   DID of the account.
 * @returns
 *   Code, or `null` when refused.
 */
async function consentCode(
  cookies: Map<string, string>,
  authorizeUrl: URL,
  did: string
): Promise<string | null> {
  await browse(cookies, authorizeUrl, authorizeUrl)
  const answer = await browse(cookies, authorizeUrl, '/@atproto/oauth-provider/~api/consent', {
    did,
  })
  return typeof answer.url === 'string' ? new URL(answer.url).searchParams.get('code') : null
}

/**
 * Get the cookies of the PDS that a response of the app sets.
 *
 * @param response
 *   Response.
 * @returns
 *   Cookies, by name.
 */
function pdsCookies(response: ApiResponse): Map<string, string> {
  const cookies = new Map<string, string>()
  const values: unknown = response.headers()['set-cookie']
  for (const value of Array.isArray(values) ? values : [values]) {
    if (typeof value !== 'string') continue
    const [pair = ''] = value.split(';')
    const index = pair.indexOf('=')
    const name = pair.slice(0, index)
    if (/^(?:dev-id|ses-id)(?::hash)?$/.test(name)) cookies.set(name, pair.slice(index + 1))
  }

  return cookies
}
