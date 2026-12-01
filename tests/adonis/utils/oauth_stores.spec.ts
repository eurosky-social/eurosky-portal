import testUtils from '@adonisjs/core/services/test_utils'
import type { NodeSavedState } from '@atproto/oauth-client-node'
import { test } from '@japa/runner'
import { stateStore } from '#utils/oauth_stores'

const state: NodeSavedState = {
  authMethod: { method: 'none' },
  dpopJwk: { crv: 'P-256', d: 'a', kty: 'EC', x: 'b', y: 'c' },
  iss: 'https://d.com',
  verifier: 'e',
}

test.group('utils / oauth stores', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should store, replace, and delete values', async function ({ assert }) {
    await stateStore.set('a', state)
    assert.deepEqual(await stateStore.get('a'), state)

    await stateStore.set('a', { ...state, verifier: 'f' })
    assert.deepEqual(await stateStore.get('a'), { ...state, verifier: 'f' })

    await stateStore.del('a')
    assert.isUndefined(await stateStore.get('a'))
  })
})
