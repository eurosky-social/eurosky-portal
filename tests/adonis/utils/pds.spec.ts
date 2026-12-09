import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import { localPdsClient, pdsClient } from '#utils/pds'
import { pdsUrl } from '../../pds.ts'
import { setEnv, signIn } from '../helpers.ts'

test.group('utils / pds', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should resolve the PDS', async function ({ assert }) {
    const { did } = await signIn()
    const { pds } = await pdsClient(did)

    assert.equal(pds, new URL(pdsUrl()).href)
  })

  test('should read own repos from the colocated PDS', async function ({ assert, cleanup }) {
    cleanup(setEnv('PDS_INTERNAL_URL', 'http://127.0.0.1:1'))
    const { client, pds } = localPdsClient()

    assert.equal(pds, new URL(pdsUrl()).href)
    await assert.rejects(function () {
      return client.listRecords('app.bsky.feed.post', { repo: 'did:web:a.com' })
    })
  })
})
