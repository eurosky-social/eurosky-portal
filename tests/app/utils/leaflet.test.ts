import assert from 'node:assert/strict'
import test from 'node:test'
import { jsonToLex } from '@atproto/lex'
import { h } from 'hastscript'
import * as lexicon from '#lexicons/index'
import { toHast } from '#utils/leaflet'

// Raw (`bafkrei`), then all-zero SHA-256 hash.
const cid = `bafkrei${'a'.repeat(52)}`
const context = { did: 'did:web:a.com', pds: 'https://b.com' } as const
const image = {
  $type: 'blob',
  mimeType: 'image/png',
  ref: { $link: cid },
  size: 1,
} as const
const text = { $type: 'pub.leaflet.blocks.text', plaintext: 'a' } as const
const paragraph = h('p', 'a')

test('toHast', function () {
  test('should support text', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [{ $type: 'pub.leaflet.pages.linearDocument', blocks: [{ block: text }] }],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [paragraph]))
  })

  test('should support headers', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.header', level: 2, plaintext: 'a' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('h2', 'a')]))
  })

  test('should cap header levels at 6', function () {
    // Built instead of parsed as it is invalid (maximum `6`); could come from a PDS.
    const content = lexicon.pub.leaflet.content.$build({
      pages: [
        {
          $type: 'pub.leaflet.pages.linearDocument',
          blocks: [{ block: { $type: 'pub.leaflet.blocks.header', level: 9, plaintext: 'a' } }],
        },
      ],
    })
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('h6', 'a')]))
  })

  test('should show images at half size', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.image',
                  alt: 'a',
                  aspectRatio: { height: 60, width: 90 },
                  image,
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    const node = h('img', { alt: 'a', height: 30, width: 45 })
    node.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [node]))
  })

  test('should not size images with a reduced ratio', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.image',
                  alt: 'a',
                  aspectRatio: { height: 9, width: 16 },
                  image,
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    const node = h('img', { alt: 'a' })
    node.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [node]))
  })

  test('should support ordered lists with `startIndex`', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.orderedList',
                  children: [{ content: text }],
                  startIndex: 3,
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('ol', { start: 3 }, [h('li', [paragraph])])]))
  })

  test('should support nested unordered lists', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.unorderedList',
                  children: [{ children: [{ content: text }], content: text }],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('ul', [h('li', [paragraph, h('ul', [h('li', [paragraph])])])])])
    )
  })

  test('should support `orderedListChildren` in unordered lists', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.unorderedList',
                  children: [
                    {
                      content: text,
                      orderedListChildren: {
                        $type: 'pub.leaflet.blocks.orderedList',
                        children: [],
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('ul', [h('li', [paragraph, h('ol')])])]))
  })

  test('should support `unorderedListChildren` in ordered lists', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.orderedList',
                  children: [
                    {
                      content: text,
                      unorderedListChildren: {
                        $type: 'pub.leaflet.blocks.unorderedList',
                        children: [],
                      },
                    },
                  ],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('ol', [h('li', [paragraph, h('ul')])])]))
  })

  test('should add a checkbox to checked items', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.unorderedList',
                  children: [{ checked: true, content: text }],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [
        h('ul', [
          h('li', [
            h('p', [h('input', { checked: true, disabled: true, type: 'checkbox' }), ' ', 'a']),
          ]),
        ]),
      ])
    )
  })

  test('should add a paragraph for checkboxes of items that are not paragraphs', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.unorderedList',
                  children: [
                    {
                      checked: false,
                      content: { $type: 'pub.leaflet.blocks.header', plaintext: 'a' },
                    },
                  ],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [
        h('ul', [
          h('li', [
            h('p', [h('input', { checked: false, disabled: true, type: 'checkbox' })]),
            h('h1', 'a'),
          ]),
        ]),
      ])
    )
  })

  test('should support blockquotes', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.blockquote', plaintext: 'a' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('blockquote', [paragraph])]))
  })

  test('should support code', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.code', plaintext: 'a' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('pre', [h('code', 'a')])]))
  })

  test('should support code w/ `language`', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              { block: { $type: 'pub.leaflet.blocks.code', language: 'js', plaintext: 'a' } },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('pre', [h('code', { className: ['language-js'] }, 'a')])])
    )
  })

  test('should map language names of Shiki', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.code',
                  language: 'shellscript',
                  plaintext: 'a',
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('pre', [h('code', { className: ['language-shell'] }, 'a')])])
    )
  })

  test('should drop `plaintext` as a language', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: { $type: 'pub.leaflet.blocks.code', language: 'plaintext', plaintext: 'a' },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('pre', [h('code', 'a')])]))
  })

  test('should support math, as code', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.math', tex: 'a' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('pre', [h('code', { className: ['language-tex'] }, 'a')])])
    )
  })

  test('should support horizontal rules', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.horizontalRule' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('hr')]))
  })

  test('should support image galleries', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.imageGallery',
                  images: [{ alt: 'a', aspectRatio: { height: 60, width: 90 }, image }],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    const node = h('img', { alt: 'a', height: 30, width: 45 })
    node.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [h('div', [node])]))
  })

  test('should support tables', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.table',
                  rows: [{ cells: [{ plaintext: 'a' }] }, { cells: [{ plaintext: 'b' }] }],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('table', [h('tbody', [h('tr', [h('td', 'a')]), h('tr', [h('td', 'b')])])])])
    )
  })

  test('should support tables w/ `headerRow`', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              {
                block: {
                  $type: 'pub.leaflet.blocks.table',
                  headerRow: true,
                  rows: [{ cells: [{ plaintext: 'a' }] }, { cells: [{ plaintext: 'b' }] }],
                },
              },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('table', [h('tbody', [h('tr', [h('th', 'a')]), h('tr', [h('td', 'b')])])])])
    )
  })

  test('should support websites, as links', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              { block: { $type: 'pub.leaflet.blocks.website', src: 'https://a.com/', title: 'b' } },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [h('p', [h('a', { href: 'https://a.com/' }, 'b')])]))
  })

  test('should use the URL for websites w/o `title`', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.website', src: 'https://a.com/' } }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(
      result,
      h(undefined, [h('p', [h('a', { href: 'https://a.com/' }, 'https://a.com/')])])
    )
  })

  test('should drop websites w/ dangerous protocols', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [
              { block: { $type: 'pub.leaflet.blocks.website', src: 'javascript:alert(1)' } },
            ],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, []))
  })

  test('should drop unknown blocks', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({
        pages: [
          {
            $type: 'pub.leaflet.pages.linearDocument',
            blocks: [{ block: { $type: 'pub.leaflet.blocks.signup' } }, { block: text }],
          },
        ],
      })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [paragraph]))
  })

  test('should drop canvas pages', function () {
    const content = lexicon.pub.leaflet.content.$parse(
      jsonToLex({ pages: [{ $type: 'pub.leaflet.pages.canvas', blocks: [] }] })
    )
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, []))
  })

  test('should support images w/o `aspectRatio`', function () {
    const content = jsonToLex({
      $type: 'pub.leaflet.content',
      pages: [
        {
          $type: 'pub.leaflet.pages.linearDocument',
          blocks: [{ block: { $type: 'pub.leaflet.blocks.image', alt: 'a', image } }],
        },
      ],
    }) as lexicon.pub.leaflet.content.Main
    const result = toHast(content, context)

    const node = h('img', { alt: 'a' })
    node.data = { blobCid: cid, blobDid: context.did, blobPds: context.pds, position: {} }

    assert.deepEqual(result, h(undefined, [node]))
  })

  test('should drop images w/o `image`', function () {
    const content = jsonToLex({
      $type: 'pub.leaflet.content',
      pages: [
        {
          $type: 'pub.leaflet.pages.linearDocument',
          blocks: [{ block: { $type: 'pub.leaflet.blocks.image' } }, { block: text }],
        },
      ],
    }) as lexicon.pub.leaflet.content.Main
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [paragraph]))
  })

  test('should drop blocks w/o `block`', function () {
    const content = jsonToLex({
      $type: 'pub.leaflet.content',
      pages: [
        {
          $type: 'pub.leaflet.pages.linearDocument',
          blocks: [{ $type: 'pub.leaflet.blocks.text', text: 'a' }, { block: text }],
        },
      ],
    }) as lexicon.pub.leaflet.content.Main
    const result = toHast(content, context)

    assert.deepEqual(result, h(undefined, [paragraph]))
  })

  test('should support content w/o `pages`', function () {
    const result = toHast({ $type: 'pub.leaflet.content' }, context)

    assert.deepEqual(result, h(undefined, []))
  })
})
