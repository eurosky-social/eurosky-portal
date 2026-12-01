import assert from 'node:assert/strict'
import test from 'node:test'
import { commaSeparated, webSocketUrl } from '#utils/env'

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
