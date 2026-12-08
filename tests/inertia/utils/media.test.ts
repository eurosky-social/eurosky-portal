import assert from 'node:assert/strict'
import test from 'node:test'
import { toMediaStyle } from '../../../inertia/utils/media.ts'

test('toMediaStyle', function () {
  test('should give nothing without aspect ratio', function () {
    assert.equal(toMediaStyle(undefined), undefined)
    assert.equal(toMediaStyle({ height: 0, width: 1 }), undefined)
  })

  test('should keep the aspect ratio, at most 16rem high', function () {
    assert.deepEqual(toMediaStyle({ height: 1620, width: 1080 }), {
      aspectRatio: '1080 / 1620',
      maxWidth: 'min(100%, 28rem, 10.667rem)',
    })
  })
})
