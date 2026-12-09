import testUtils from '@adonisjs/core/services/test_utils'
import { type Client, getBlobCidString } from '@atproto/lex'
import { test } from '@japa/runner'
import sharp from 'sharp'
import * as lexicon from '#lexicons/index'
import storageService from '#services/storage_service'
import { pdsUrl } from '../../pds.ts'
import { setEnv, signIn } from '../helpers.ts'

test.group('services / storage / getStorage', function (group) {
  group.each.setup(function () {
    return testUtils.db().wrapInGlobalTransaction()
  })

  test('should be empty without blobs', async function ({ assert }) {
    const { did } = await signIn()
    const result = await storageService.getStorage({ did })

    assert.deepEqual(result, { blobs: [], next: null, pds: pdsUrl(), state: 'ready' })
  })

  test('should list blobs with their type and size', async function ({ assert }) {
    const { did, repo } = await signIn()
    const { cid, size } = await addImage(repo)
    const result = await storageService.getStorage({ did })

    assert.deepEqual(result, {
      blobs: [{ category: 'image', cid, mimeType: 'image/png', size }],
      next: null,
      pds: pdsUrl(),
      state: 'ready',
    })
  })

  test('should fail when the PDS cannot be reached', async function ({ assert, cleanup }) {
    const { did } = await signIn()
    cleanup(setEnv('PDS_INTERNAL_URL', 'http://127.0.0.1:1'))
    const result = await storageService.getStorage({ did })

    assert.deepEqual(result, { state: 'failed' })
  })
})

/**
 * Add an image to a repo, used in a post, as blobs only stay when used.
 *
 * @param repo
 *   Client for the repo.
 * @returns
 *   CID and size of the image.
 */
async function addImage(repo: Client): Promise<{ cid: string; size: number }> {
  const data = await sharp({
    create: { background: '#ff0000', channels: 3, height: 1, width: 1 },
  })
    .png()
    .toBuffer()
  const { body } = await repo.uploadBlob(data, { encoding: 'image/png' })
  await repo.create(lexicon.app.bsky.feed.post.main, {
    createdAt: '2026-01-01T00:00:00.000Z',
    embed: lexicon.app.bsky.embed.images.main.build({
      images: [{ alt: '', image: body.blob }],
    }),
    text: '',
  })

  return { cid: getBlobCidString(body.blob), size: data.byteLength }
}
