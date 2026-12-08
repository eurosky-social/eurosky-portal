import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import IdentityService from '#services/identity_service'
import { PdsNotOursError, pdsClient } from '#utils/pds'
import { pdsUrl } from '../../pds.ts'
import { signIn } from '../helpers.ts'

test.group('utils / pds', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should resolve the PDS', async function ({ assert }) {
    const { did } = await signIn()
    const { pds } = await pdsClient(did)

    assert.equal(pds, new URL(pdsUrl()).href)
  })

  test('should refuse a PDS that is not ours', async function ({ assert }) {
    const { did } = await signIn()
    const identity = await app.container.make(IdentityService)
    const pdsOrigins = identity.pdsOrigins
    identity.pdsOrigins = new Set()

    try {
      await assert.rejects(function () {
        return pdsClient(did)
      }, PdsNotOursError)
    } finally {
      identity.pdsOrigins = pdsOrigins
    }
  })
})
