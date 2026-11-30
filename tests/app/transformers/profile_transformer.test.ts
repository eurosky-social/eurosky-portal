import assert from 'node:assert/strict'
import test from 'node:test'
import type { Profile } from '#extensions/atprotouser'
import ProfileTransformer from '#transformers/profile_transformer'

test('ProfileTransformer', function () {
  test('should keep the avatar and display name', function () {
    const profile: Profile = {
      avatar: 'https://a.com',
      did: 'did:web:b.com',
      displayName: 'c',
      followersCount: 1,
      handle: 'd.com',
    }
    const result = new ProfileTransformer(profile).toObject()

    assert.deepEqual(result, { avatar: 'https://a.com', displayName: 'c' })
  })
})
