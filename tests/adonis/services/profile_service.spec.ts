import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'
import sharp from 'sharp'
import * as lexicon from '#lexicons/index'
import { ProfileService } from '#services/profile_service'
import { pdsUrl } from '../../pds.ts'
import { signIn } from '../helpers.ts'

test.group('ProfileService', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should get a profile from the repo', async function ({ assert }) {
    const { did, repo } = await signIn()
    const data = await sharp({
      create: { background: '#ff0000', channels: 3, height: 1, width: 1 },
    })
      .png()
      .toBuffer()
    const { body } = await repo.uploadBlob(data, { encoding: 'image/png' })
    await repo.create(lexicon.app.bsky.actor.profile.main, { avatar: body.blob, displayName: 'a' })
    const result = await new ProfileService().getProfile(did)

    assert.equal(result.displayName, 'a')
    assert.equal(result.avatar?.did, did)
    assert.equal(result.avatar?.pds, new URL(pdsUrl()).href)
  })

  test('should get nothing without profile', async function ({ assert }) {
    const { did } = await signIn()
    const result = await new ProfileService().getProfile(did)

    assert.deepEqual(result, { avatar: undefined, displayName: undefined })
  })
})
