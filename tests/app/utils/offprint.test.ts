import assert from 'node:assert/strict'
import test from 'node:test'
import { parseCid } from '@atproto/lex'
import { h } from 'hastscript'
import { toHast } from '#utils/offprint'

// Raw (`bafkrei`), then all-zero SHA-256 hash.
const cid = `bafkrei${'a'.repeat(52)}`
const context = { did: 'did:web:a.com', pds: 'https://b.com' } as const
const text = { $type: 'app.offprint.block.text', plaintext: 'a' } as const

test('toHast', function () {
  test('should support text', function () {
    const result = toHast({ items: [text] }, context)

    assert.deepEqual(result, h(undefined, [h('p', 'a')]))
  })

  test('should support facets', function () {
    const result = toHast(
      {
        items: [
          {
            $type: 'app.offprint.block.text',
            facets: [
              {
                features: [{ $type: 'app.offprint.richtext.facet#bold' }],
                index: { byteEnd: 1, byteStart: 0 },
              },
            ],
            plaintext: 'ab',
          },
        ],
      },
      context
    )

    assert.deepEqual(result, h(undefined, [h('p', [h('strong', 'a'), 'b'])]))
  })

  test('should support headings', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.heading', level: 2, plaintext: 'a' }] },
      context
    )

    assert.deepEqual(result, h(undefined, [h('h2', 'a')]))
  })

  test('should support block quotes', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.blockquote', content: [text] }] },
      context
    )

    assert.deepEqual(result, h(undefined, [h('blockquote', [h('p', 'a')])]))
  })

  test('should support callouts', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.callout', plaintext: 'a' }] },
      context
    )

    assert.deepEqual(result, h(undefined, [h('blockquote', [h('p', 'a')])]))
  })

  test('should support bullet lists', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.bulletList', children: [{ content: text }] }] },
      context
    )

    assert.deepEqual(result, h(undefined, [h('ul', [h('li', [h('p', 'a')])])]))
  })

  test('should support nested lists', function () {
    const result = toHast(
      {
        items: [
          {
            $type: 'app.offprint.block.bulletList',
            children: [{ children: [{ content: text }], content: text }],
          },
        ],
      },
      context
    )

    assert.deepEqual(
      result,
      h(undefined, [h('ul', [h('li', [h('p', 'a'), h('ul', [h('li', [h('p', 'a')])])])])])
    )
  })

  test('should support ordered lists', function () {
    const result = toHast(
      {
        items: [
          { $type: 'app.offprint.block.orderedList', children: [{ content: text }], start: 3 },
        ],
      },
      context
    )

    assert.deepEqual(result, h(undefined, [h('ol', { start: 3 }, [h('li', [h('p', 'a')])])]))
  })

  test('should support task lists', function () {
    const result = toHast(
      {
        items: [
          { $type: 'app.offprint.block.taskList', children: [{ checked: true, content: text }] },
        ],
      },
      context
    )

    assert.deepEqual(
      result,
      h(undefined, [
        h('ul', { className: ['contains-task-list'] }, [
          h('li', { className: ['task-list-item'] }, [
            h('p', [h('input', { checked: true, disabled: true, type: 'checkbox' }), ' ', 'a']),
          ]),
        ]),
      ])
    )
  })

  test('should support code', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.codeBlock', code: 'a', language: 'js' }] },
      context
    )

    assert.deepEqual(
      result,
      h(undefined, [h('pre', [h('code', { className: ['language-js'] }, 'a')])])
    )
  })

  test('should support plain code', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.codeBlock', code: 'a', language: 'plaintext' }] },
      context
    )

    assert.deepEqual(result, h(undefined, [h('pre', [h('code', 'a')])]))
  })

  test('should support horizontal rules', function () {
    const result = toHast({ items: [{ $type: 'app.offprint.block.horizontalRule' }] }, context)

    assert.deepEqual(result, h(undefined, [h('hr')]))
  })

  test('should support bookmarks', function () {
    const result = toHast(
      {
        items: [
          { $type: 'app.offprint.block.webBookmark', href: 'https://example.com', title: 'a' },
        ],
      },
      context
    )

    assert.deepEqual(result, h(undefined, [h('p', [h('a', { href: 'https://example.com' }, 'a')])]))
  })

  test('should support images larger than the lexicon allows', function () {
    const result = toHast(
      {
        items: [
          {
            $type: 'app.offprint.block.image',
            alt: 'a',
            aspectRatio: { height: 200, width: 100 },
            image: { $type: 'blob', mimeType: 'image/png', ref: parseCid(cid), size: 100_000_000 },
          },
        ],
      },
      context
    )
    const image = h('img', { alt: 'a', height: 100, width: 50 })
    image.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [image]))
  })

  test('should support image grids', function () {
    const blob = { $type: 'blob', mimeType: 'image/png', ref: parseCid(cid), size: 1 } as const
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.imageGrid', images: [{ blob }, { blob }] }] },
      context
    )
    const image = h('img')
    image.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [h('div', [image, image])]))
  })

  test('should drop other blocks', function () {
    const result = toHast(
      { items: [{ $type: 'app.offprint.block.webEmbed', href: 'https://example.com' }] },
      context
    )

    assert.deepEqual(result, h(undefined, []))
  })

  test('should not support content in a blob', function () {
    const result = toHast({}, context)

    assert.equal(result, undefined)
  })
})
