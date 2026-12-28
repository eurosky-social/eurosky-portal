import assert from 'node:assert/strict'
import test from 'node:test'
import { type JsonValue, jsonToLex } from '@atproto/lex'
import type { ElementContent } from 'hast'
import { h } from 'hastscript'
import * as lexicon from '#lexicons/index'
import { toHast } from '#utils/pckt'

// Raw (`bafkrei`), then all-zero SHA-256 hash.
const cid = `bafkrei${'a'.repeat(52)}`
const context = { did: 'did:web:a.com', pds: 'https://b.com' } as const
const text = { $type: 'blog.pckt.block.text', plaintext: 'a' } as const
const paragraph = h('p', 'a')

/**
 * @param items
 *   Blocks.
 * @returns
 *   Children of the root.
 */
function children(items: Array<JsonValue>): Array<ElementContent> | undefined {
  const content = lexicon.blog.pckt.content.$parse(jsonToLex({ items }))
  return toHast(content, context)?.children as Array<ElementContent> | undefined
}

test('toHast', function () {
  test('should support text', function () {
    const result = children([text])

    assert.deepEqual(result, [paragraph])
  })

  test('should support facets', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.text',
        facets: [
          {
            features: [{ $type: 'blog.pckt.richtext.facet#bold' }],
            index: { byteEnd: 1, byteStart: 0 },
          },
        ],
        plaintext: 'ab',
      },
    ])

    assert.deepEqual(result, [h('p', [h('strong', 'a'), 'b'])])
  })

  test('should support headings', function () {
    const result = children([{ $type: 'blog.pckt.block.heading', level: 2, plaintext: 'a' }])

    assert.deepEqual(result, [{ ...paragraph, tagName: 'h2' }])
  })

  test('should support ordered lists, w/ `start` in `attrs`', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.orderedList',
        attrs: { start: 3 },
        content: [{ $type: 'blog.pckt.block.listItem', content: [text] }],
      },
    ])

    assert.deepEqual(result, [h('ol', { start: 3 }, [h('li', [paragraph])])])
  })

  test('should support nested bullet lists', function () {
    const nested = {
      $type: 'blog.pckt.block.bulletList',
      content: [{ $type: 'blog.pckt.block.listItem', content: [text] }],
    }
    const result = children([
      {
        $type: 'blog.pckt.block.bulletList',
        content: [{ $type: 'blog.pckt.block.listItem', content: [text, nested] }],
      },
    ])
    const item = h('li', [paragraph])

    assert.deepEqual(result, [h('ul', [h('li', [paragraph, h('ul', [item])])])])
  })

  test('should support task lists', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.taskList',
        content: [{ $type: 'blog.pckt.block.taskItem', checked: true, content: [text] }],
      },
    ])

    assert.deepEqual(result, [
      h('ul', { className: ['contains-task-list'] }, [
        h('li', { className: ['task-list-item'] }, [
          h('p', [h('input', { checked: true, disabled: true, type: 'checkbox' }), ' ', 'a']),
        ]),
      ]),
    ])
  })

  test('should support block quotes', function () {
    const result = children([{ $type: 'blog.pckt.block.blockquote', content: [text] }])

    assert.deepEqual(result, [h('blockquote', [paragraph])])
  })

  test('should support code, w/ `language` in `attrs`', function () {
    const result = children([
      { $type: 'blog.pckt.block.codeBlock', attrs: { language: 'js' }, plaintext: 'a()' },
    ])

    assert.deepEqual(result, [h('pre', [h('code', { className: ['language-js'] }, 'a()')])])
  })

  test('should support horizontal rules', function () {
    const result = children([{ $type: 'blog.pckt.block.horizontalRule' }])

    assert.deepEqual(result, [h('hr')])
  })

  test('should support tables, w/ `colspan` in `attrs`', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.table',
        content: [
          {
            $type: 'blog.pckt.block.tableRow',
            content: [
              { $type: 'blog.pckt.block.tableHeader', attrs: { colspan: 2 }, content: [text] },
            ],
          },
          {
            $type: 'blog.pckt.block.tableRow',
            content: [{ $type: 'blog.pckt.block.tableCell', content: [text] }],
          },
        ],
      },
    ])

    assert.deepEqual(result, [
      h('table', [
        h('tbody', [
          h('tr', [h('th', { colSpan: 2 }, [paragraph])]),
          h('tr', [h('td', [paragraph])]),
        ]),
      ]),
    ])
  })

  test('should support images, w/ dimensions in `attrs`', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.image',
        attrs: {
          alt: 'b',
          blob: { $type: 'blob', mimeType: 'image/png', ref: { $link: cid }, size: 1 },
          naturalHeight: 200,
          naturalWidth: 100,
          src: `blob:${cid}`,
        },
      },
    ])

    const node = h('img', { alt: 'b', height: 100, width: 50 })
    node.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, [node])
  })

  test('should drop images w/o blob', function () {
    const result = children([
      { $type: 'blog.pckt.block.image', attrs: { src: 'https://c.com/d.png' } },
    ])

    assert.deepEqual(result, [])
  })

  test('should drop unknown and invalid blocks', function () {
    const result = children([
      { $type: 'blog.pckt.block.iframe', url: 'https://c.com' },
      { $type: 'blog.pckt.block.text' },
      text,
    ])

    assert.deepEqual(result, [paragraph])
  })

  test('should not support content in a blob', function () {
    const content = lexicon.blog.pckt.content.$parse(
      jsonToLex({
        blob: { $type: 'blob', mimeType: 'application/json', ref: { $link: cid }, size: 1 },
      })
    )
    const result = toHast(content, context)

    assert.equal(result, undefined)
  })
})
