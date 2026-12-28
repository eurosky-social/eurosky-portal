import assert from 'node:assert/strict'
import test from 'node:test'
import { createStarryNight } from '@wooorm/starry-night'
import { h } from 'hastscript'
import { grammars, highlight } from '../../../inertia/utils/highlight.ts'

const starryNight = await createStarryNight(grammars)

test('highlight', function () {
  test('should highlight code', function () {
    const tree = h('code', { className: ['language-js'] }, 'null')
    highlight(tree, starryNight)

    assert.deepEqual(
      tree,
      h('code', { className: ['language-js'] }, [h('span', { className: ['pl-c1'] }, 'null')])
    )
  })

  test('should support languages that are not common', function () {
    const tree = h('code', { className: ['language-tex'] }, '\\alpha')
    highlight(tree, starryNight)

    assert.deepEqual(
      tree,
      h('code', { className: ['language-tex'] }, [h('span', { className: ['pl-c1'] }, '\\alpha')])
    )
  })

  test('should ignore unknown languages', function () {
    const tree = h('code', { className: ['language-a'] }, 'null')
    highlight(tree, starryNight)

    assert.deepEqual(tree, h('code', { className: ['language-a'] }, 'null'))
  })

  test('should ignore code without a language', function () {
    const tree = h('code', 'null')
    highlight(tree, starryNight)

    assert.deepEqual(tree, h('code', 'null'))
  })
})
