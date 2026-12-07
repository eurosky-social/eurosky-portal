import assert from 'node:assert/strict'
import test from 'node:test'
import { type JsonValue, jsonToLex } from '@atproto/lex'
import type { ElementContent } from 'hast'
import * as lexicon from '#lexicons/index'
import { toHast } from '#utils/pckt'

// Raw (`bafkrei`), then all-zero SHA-256 hash.
const cid = `bafkrei${'a'.repeat(52)}`
const context = { did: 'did:web:a.com', pds: 'https://b.com' } as const
const text = { $type: 'blog.pckt.block.text', plaintext: 'a' } as const
const paragraph = {
  children: [{ type: 'text', value: 'a' }],
  properties: {},
  tagName: 'p',
  type: 'element',
} as const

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

    assert.deepEqual(result, [
      {
        children: [
          {
            children: [{ type: 'text', value: 'a' }],
            properties: {},
            tagName: 'strong',
            type: 'element',
          },
          { type: 'text', value: 'b' },
        ],
        properties: {},
        tagName: 'p',
        type: 'element',
      },
    ])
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

    assert.deepEqual(result, [
      {
        children: [{ children: [paragraph], properties: {}, tagName: 'li', type: 'element' }],
        properties: { start: 3 },
        tagName: 'ol',
        type: 'element',
      },
    ])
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
    const item = { children: [paragraph], properties: {}, tagName: 'li', type: 'element' }

    assert.deepEqual(result, [
      {
        children: [
          {
            children: [
              paragraph,
              { children: [item], properties: {}, tagName: 'ul', type: 'element' },
            ],
            properties: {},
            tagName: 'li',
            type: 'element',
          },
        ],
        properties: {},
        tagName: 'ul',
        type: 'element',
      },
    ])
  })

  test('should support task lists', function () {
    const result = children([
      {
        $type: 'blog.pckt.block.taskList',
        content: [{ $type: 'blog.pckt.block.taskItem', checked: true, content: [text] }],
      },
    ])

    assert.deepEqual(result, [
      {
        children: [
          {
            children: [
              {
                children: [
                  {
                    children: [],
                    properties: { checked: true, disabled: true, type: 'checkbox' },
                    tagName: 'input',
                    type: 'element',
                  },
                  { type: 'text', value: ' ' },
                  { type: 'text', value: 'a' },
                ],
                properties: {},
                tagName: 'p',
                type: 'element',
              },
            ],
            properties: { className: ['task-list-item'] },
            tagName: 'li',
            type: 'element',
          },
        ],
        properties: { className: ['contains-task-list'] },
        tagName: 'ul',
        type: 'element',
      },
    ])
  })

  test('should support block quotes', function () {
    const result = children([{ $type: 'blog.pckt.block.blockquote', content: [text] }])

    assert.deepEqual(result, [
      { children: [paragraph], properties: {}, tagName: 'blockquote', type: 'element' },
    ])
  })

  test('should support code, w/ `language` in `attrs`', function () {
    const result = children([
      { $type: 'blog.pckt.block.codeBlock', attrs: { language: 'js' }, plaintext: 'a()' },
    ])

    assert.deepEqual(result, [
      {
        children: [
          {
            children: [{ type: 'text', value: 'a()' }],
            properties: { className: ['language-js'] },
            tagName: 'code',
            type: 'element',
          },
        ],
        properties: {},
        tagName: 'pre',
        type: 'element',
      },
    ])
  })

  test('should support horizontal rules', function () {
    const result = children([{ $type: 'blog.pckt.block.horizontalRule' }])

    assert.deepEqual(result, [{ children: [], properties: {}, tagName: 'hr', type: 'element' }])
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
      {
        children: [
          {
            children: [
              {
                children: [
                  {
                    children: [paragraph],
                    properties: { colSpan: 2, rowSpan: undefined },
                    tagName: 'th',
                    type: 'element',
                  },
                ],
                properties: {},
                tagName: 'tr',
                type: 'element',
              },
              {
                children: [
                  {
                    children: [paragraph],
                    properties: { colSpan: undefined, rowSpan: undefined },
                    tagName: 'td',
                    type: 'element',
                  },
                ],
                properties: {},
                tagName: 'tr',
                type: 'element',
              },
            ],
            properties: {},
            tagName: 'tbody',
            type: 'element',
          },
        ],
        properties: {},
        tagName: 'table',
        type: 'element',
      },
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

    assert.deepEqual(result, [
      {
        children: [],
        data: { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} },
        properties: { alt: 'b', height: 100, width: 50 },
        tagName: 'img',
        type: 'element',
      },
    ])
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
