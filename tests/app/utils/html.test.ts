import assert from 'node:assert/strict'
import test from 'node:test'
import { h } from 'hastscript'
import { htmlToHast } from '#utils/html'

test('htmlToHast', function () {
  test('should keep content', function () {
    const result = htmlToHast('<p>a <b>b</b></p>')

    assert.deepEqual(result, [h('p', ['a ', h('b', 'b')])])
  })

  test('should drop scripts and handlers', function () {
    const result = htmlToHast('<img onerror="a()" src="b"><script>c()</script>')

    assert.deepEqual(result, [h('img', { src: 'b' })])
  })

  test('should drop `javascript:` links', function () {
    const result = htmlToHast('<a href="javascript:a()">b</a>')

    assert.deepEqual(result, [h('a', 'b')])
  })

  test('should truncate long content', function () {
    const result = htmlToHast('<p>' + 'a'.repeat(5000) + '</p>')

    assert.ok(JSON.stringify(result).length < 4200)
  })
})
