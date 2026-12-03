import cache from '@adonisjs/cache/services/main'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import Account from '#models/account'
import { testEnv } from '../env.ts'

const tree = { children: [{ type: 'text', value: 'a' }], type: 'root' }

test.group('auth / guests', function () {
  for (const path of ['/activity', '/dashboard', '/files', '/onboarding']) {
    test(`should redirect \`${path}\` to \`/login\``, async function ({ client }) {
      const response = await client.get(path).redirects(0)

      response.assertHeader('location', '/login')
      response.assertStatus(302)
    })
  }
})

test.group('auth / GET /create-account', function () {
  test('should render `create-account`', async function ({ client }) {
    await cache.set({ key: 'legal:privacy', value: { effectiveAt: '2026-01-01', tree } })
    await cache.set({ key: 'legal:terms', value: { effectiveAt: '2026-01-01', tree } })

    const response = await client.get('/create-account').withInertia()

    response.assertInertiaComponent('create-account')
    response.assertStatus(200)
  })

  test('should include the legal documents', async function ({ client }) {
    await cache.set({ key: 'legal:privacy', value: { effectiveAt: '2026-01-01', tree } })
    await cache.set({ key: 'legal:terms', value: { effectiveAt: '2026-01-01', tree } })

    const response = await client.get('/create-account').withInertia()

    response.assertInertiaPropsContains({ legalDocuments: { privacy: tree, terms: tree } })
  })
})

test.group('auth / GET /login', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should render `login`', async function ({ client }) {
    const response = await client.get('/login').withInertia()

    response.assertInertiaComponent('login')
    response.assertStatus(200)
  })

  test('should include the migration service', async function ({ client }) {
    const response = await client.get('/login').withInertia()

    response.assertInertiaPropsContains({ migrationUrl: testEnv.MIGRATION_SERVICE })
  })

  test('should include the last accounts, newest first', async function ({ client }) {
    await Account.createMany([
      { did: 'did:plc:a', handle: 'a.test' },
      { did: 'did:plc:c', handle: 'c.test' },
    ])
    const response = await client
      .get('/login')
      .withCookie('last_accounts', ['did:plc:c', 'did:plc:a'])
      .withInertia()

    response.assertInertiaPropsContains({
      lastAccounts: [
        { did: 'did:plc:c', handle: 'c.test' },
        { did: 'did:plc:a', handle: 'a.test' },
      ],
    })
  })

  test('should ignore last accounts without handle', async function ({ client }) {
    await Account.create({ did: 'did:plc:b' })
    const response = await client
      .get('/login')
      .withCookie('last_accounts', ['did:plc:b'])
      .withInertia()

    response.assertInertiaPropsContains({ lastAccounts: [] })
  })

  test('should ignore last accounts that are not DIDs', async function ({ client }) {
    const response = await client.get('/login').withCookie('last_accounts', ['<b>']).withInertia()

    response.assertInertiaPropsContains({ lastAccounts: [] })
  })
})

test.group('auth / DELETE /login/accounts/:did', function () {
  test('should forget an account', async function ({ assert, client }) {
    const response = await client
      .delete('/login/accounts/did:plc:a')
      .withCookie('last_accounts', ['did:plc:b', 'did:plc:a', 'did:plc:c'])
      .withCsrfToken()
      .redirects(0)

    response.assertHeader('location', '/login')
    assert.deepEqual(response.cookie('last_accounts')?.value, ['did:plc:b', 'did:plc:c'])
  })
})

test.group('auth / GET /', function () {
  test('should not offer signing in first to new people', async function ({ client }) {
    const response = await client.get('/').withInertia()

    response.assertInertiaPropsContains({ returning: false })
  })

  test('should offer signing in first to returning people', async function ({ client }) {
    const response = await client.get('/').withCookie('last_accounts', ['did:plc:a']).withInertia()

    response.assertInertiaPropsContains({ returning: true })
  })
})
