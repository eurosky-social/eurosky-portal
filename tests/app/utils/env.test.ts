import assert from 'node:assert/strict'
import test from 'node:test'
import { generateKeyPairSync } from 'node:crypto'
import { commaSeparated, oauthPrivateKey, webSocketUrl } from '#utils/env'

test('commaSeparated', function () {
  test('should split on commas and trim', function () {
    const result = commaSeparated()('A', ' a , b ')

    assert.deepEqual(result, ['a', 'b'])
  })

  test('should drop empty items', function () {
    const result = commaSeparated()('A', 'a,,b,')

    assert.deepEqual(result, ['a', 'b'])
  })

  test('should be `undefined` if not set', function () {
    const result = commaSeparated()('A', undefined)

    assert.equal(result, undefined)
  })

  test('should be `undefined` if empty', function () {
    const result = commaSeparated()('A', '')

    assert.equal(result, undefined)
  })

  test('should validate each item', function () {
    const result = commaSeparated(function (key, value) {
      return key + ':' + value
    })('A', 'a,b')

    assert.deepEqual(result, ['A:a', 'A:b'])
  })
})

test('webSocketUrl', function () {
  test('should allow `wss:`', function () {
    const result = webSocketUrl('A', 'wss://a.com')

    assert.equal(result, 'wss://a.com')
  })

  test('should allow `ws:`', function () {
    const result = webSocketUrl('A', 'ws://127.0.0.1:1234')

    assert.equal(result, 'ws://127.0.0.1:1234')
  })

  test('should be `undefined` if not set', function () {
    const result = webSocketUrl('A', undefined)

    assert.equal(result, undefined)
  })

  test('should not allow other URLs', function () {
    assert.throws(function () {
      webSocketUrl('A', 'https://a.com')
    }, /`ws:` or `wss:`/)
  })
})

test('oauthPrivateKey', function () {
  const { d, ...ec } = generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({
    format: 'jwk',
  })
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({
    format: 'jwk',
  })

  test('should allow an ES256 private key with `kid`', function () {
    const value = JSON.stringify({ ...ec, d, kid: 'a' })
    const result = oauthPrivateKey('A', value)

    assert.equal(result?.release(), value)
  })

  test('should be `undefined` if not set', function () {
    const result = oauthPrivateKey('A', undefined)

    assert.equal(result, undefined)
  })

  for (const [name, value] of [
    ['RSA keys', JSON.stringify({ ...rsa, kid: 'a' })],
    ['keys w/o `kid`', JSON.stringify({ ...ec, d })],
    ['public keys', JSON.stringify({ ...ec, kid: 'a' })],
    ['other values', 'not-json'],
  ] as const) {
    test(`should not allow ${name}, w/o showing them`, function () {
      assert.throws(
        function () {
          oauthPrivateKey('A', value)
        },
        function (error: Error) {
          return error.message.includes('ES256') && !error.message.includes(value)
        }
      )
    })
  }
})
