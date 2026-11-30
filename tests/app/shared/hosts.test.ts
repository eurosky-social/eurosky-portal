import assert from 'node:assert/strict'
import test from 'node:test'
import { hostName } from '#shared/hosts'

test('hostName', function () {
  test('should get the name of a known host', function () {
    assert.equal(hostName('https://eurosky.social'), 'Eurosky')
  })

  test('should ignore a path', function () {
    assert.equal(hostName('https://bsky.social/hi'), 'Bluesky')
  })

  test('should not get other hosts', function () {
    assert.equal(hostName('https://pds.example.com'), undefined)
  })
})
