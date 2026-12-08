import assert from 'node:assert/strict'
import test from 'node:test'
import { toShortUrl, toUrlLabel } from '#shared/url'

test('toShortUrl', function () {
  test('should drop the protocol', function () {
    assert.equal(toShortUrl('https://a.com/b'), 'a.com/b')
  })

  test('should drop a lone slash', function () {
    assert.equal(toShortUrl('https://a.com/'), 'a.com')
  })

  test('should keep a path of 15 characters', function () {
    assert.equal(toShortUrl('https://a.com/abcdefghijklmn'), 'a.com/abcdefghijklmn')
  })

  test('should cut off a longer path, keeping the host', function () {
    assert.equal(
      toShortUrl('https://bsky.app/profile/wooorm.com/post/3n43vklejok2f'),
      'bsky.app/profile/wooo...'
    )
    assert.equal(
      toShortUrl('https://mu.social/profile/wooorm.com/post/3n43vklejok2f'),
      'mu.social/profile/wooo...'
    )
  })

  test('should count search and hash', function () {
    assert.equal(toShortUrl('https://a.com/b?c=d#efghijklmnop'), 'a.com/b?c=d#efghij...')
  })

  test('should keep other protocols', function () {
    assert.equal(toShortUrl('mailto:a@b.c'), 'mailto:a@b.c')
  })

  test('should keep invalid URLs', function () {
    assert.equal(toShortUrl('a'), 'a')
  })
})

test('toUrlLabel', function () {
  const url = 'https://mu.social/profile/wooorm.com/post/3n43vklejok2f'

  test('should find a full URL', function () {
    assert.equal(toUrlLabel(url, url), 'full')
  })

  test('should find a URL without protocol', function () {
    assert.equal(toUrlLabel('a.com/b', 'https://a.com/b'), 'short')
  })

  test('should find a URL without protocol and trailing slash', function () {
    assert.equal(toUrlLabel('a.com', 'https://a.com/'), 'short')
  })

  test('should find a URL shortened by Bluesky (or Mu)', function () {
    assert.equal(toUrlLabel('mu.social/profile/wooo...', url), 'short')
  })

  test('should find a URL shortened differently', function () {
    assert.equal(toUrlLabel('mu.social/profile/wooorm.co…', url), 'short')
  })

  test('should not find other text', function () {
    assert.equal(toUrlLabel('next thread', url), undefined)
  })

  test('should not find a cut off URL without ellipsis', function () {
    assert.equal(toUrlLabel('mu.social/profile', url), undefined)
  })

  test('should not find text without the whole host', function () {
    assert.equal(toUrlLabel('mu...', url), undefined)
  })

  test('should not find text of another URL', function () {
    assert.equal(toUrlLabel('bsky.app/profile/wooo...', url), undefined)
  })

  test('should not find text for an invalid URL', function () {
    assert.equal(toUrlLabel('a...', 'a'), undefined)
  })
})
