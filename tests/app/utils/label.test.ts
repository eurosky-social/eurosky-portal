import assert from 'node:assert/strict'
import test from 'node:test'
import type * as lexicon from '#lexicons/index'
import { toWarning } from '#utils/label'

const src = 'did:plc:ar7c4by46qjdydhdevvrndac'
const cts = '2026-01-01T00:00:00.000Z'
const uri = 'at://did:web:a.com/app.bsky.feed.post/b'

/**
 * @param val
 *   Value.
 * @param fields
 *   Other fields.
 * @returns
 *   Label.
 */
function label(
  val: string,
  fields?: Partial<lexicon.com.atproto.label.defs.Label>
): lexicon.com.atproto.label.defs.Label {
  return { cts, src, uri, val, ...fields }
}

/**
 * @param values
 *   Values.
 * @returns
 *   Self labels.
 */
function selfLabels(...values: Array<string>): lexicon.com.atproto.label.defs.SelfLabels & {
  $type: 'com.atproto.label.defs#selfLabels'
} {
  return { $type: 'com.atproto.label.defs#selfLabels', values: values.map((val) => ({ val })) }
}

test('toWarning', function () {
  test('should not warn without labels', function () {
    assert.equal(toWarning(undefined), false)
    assert.equal(toWarning(selfLabels(), []), false)
  })

  test('should not warn for unknown values', function () {
    assert.equal(toWarning(selfLabels('spam'), [label('rude')]), false)
  })

  test('should warn for self labels', function () {
    assert.equal(toWarning(selfLabels('nudity')), true)
    assert.equal(toWarning(selfLabels('graphic-media')), true)
  })

  test('should warn for labels from labelers', function () {
    assert.equal(toWarning(undefined, [label('porn')]), true)
    assert.equal(toWarning(undefined, [label('!hide')]), true)
  })

  test('should ignore negated labels', function () {
    assert.equal(toWarning(undefined, [label('porn'), label('porn', { neg: true })]), false)
  })

  test('should ignore expired labels', function () {
    assert.equal(toWarning(undefined, [label('porn', { exp: cts })]), false)
  })
})
