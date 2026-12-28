import type { ElementContent, Element, Properties, Root } from 'hast'
import { h } from 'hastscript'
import * as lexicon from '#lexicons/index'
import { type Context, toBlobLocator } from '#utils/blob'
import { toHast as richtext } from '#utils/pckt_richtext'

// Note: pckt writes some fields in `attrs`
// (`start` of ordered lists, `language` of code, `colspan` of cells,
// `naturalWidth` of images),
// where the lexicons have them at the top level, or not at all.
// So we look at both.
// Colors, alignment, embeds, and such are deliberately dropped.

/**
 * Turn a block into hast.
 *
 * @param value
 *   Block (unknown, validated here).
 * @param context
 *   DID + PDS.
 * @returns
 *   Node, if supported.
 */
function block(value: unknown, context: Context): ElementContent | undefined {
  const blockquote = lexicon.blog.pckt.block.blockquote.$ifMatches(value)
  if (blockquote) {
    return h('blockquote', blocks(blockquote.content, context))
  }

  const codeBlock = lexicon.blog.pckt.block.codeBlock.$ifMatches(value)
  if (codeBlock) {
    const language = codeBlock.language ?? attr(codeBlock, 'language')
    const className =
      typeof language === 'string' && language ? ['language-' + language] : undefined
    return h('pre', [h('code', { className }, codeBlock.plaintext)])
  }

  const heading = lexicon.blog.pckt.block.heading.$ifMatches(value)
  if (heading) {
    const rank = Math.min(Math.max(heading.level ?? 1, 1), 6)
    return h(`h${rank}`, richtext(heading.plaintext, heading.facets))
  }

  if (lexicon.blog.pckt.block.horizontalRule.$ifMatches(value)) {
    return h('hr')
  }

  const image = lexicon.blog.pckt.block.image.$ifMatches(value)
  if (image) return toImage(image, context)

  const orderedList = lexicon.blog.pckt.block.orderedList.$ifMatches(value)
  const list = orderedList ?? lexicon.blog.pckt.block.bulletList.$ifMatches(value)
  if (list) {
    const start = orderedList ? (orderedList.start ?? attr(orderedList, 'start')) : undefined
    return h(
      orderedList ? 'ol' : 'ul',
      { start: typeof start === 'number' && start !== 1 ? start : undefined },
      list.content.map((item) => h('li', blocks(item.content, context)))
    )
  }

  const table = lexicon.blog.pckt.block.table.$ifMatches(value)
  if (table) {
    return h('table', [
      h(
        'tbody',
        table.content.map((row) =>
          h(
            'tr',
            row.content.flatMap((value) => {
              // Cells contain blocks (paragraphs), as in HTML; not inline content.
              const header = lexicon.blog.pckt.block.tableHeader.$ifMatches(value)
              const cell = header ?? lexicon.blog.pckt.block.tableCell.$ifMatches(value)
              if (!cell) return []
              const colSpan = cell.colspan ?? attr(cell, 'colspan')
              const rowSpan = cell.rowspan ?? attr(cell, 'rowspan')
              return h(
                header ? 'th' : 'td',
                {
                  colSpan: typeof colSpan === 'number' ? colSpan : undefined,
                  rowSpan: typeof rowSpan === 'number' ? rowSpan : undefined,
                },
                blocks(cell.content, context)
              )
            })
          )
        )
      ),
    ])
  }

  const taskList = lexicon.blog.pckt.block.taskList.$ifMatches(value)
  if (taskList) {
    return h(
      'ul',
      { className: ['contains-task-list'] },
      taskList.content.map((item) => taskItem(item, context))
    )
  }

  const text = lexicon.blog.pckt.block.text.$ifMatches(value)
  if (text) {
    return h('p', richtext(text.plaintext, text.facets))
  }

  // Else: `blog.pckt.block.blueskyEmbed`, `gallery`, `iframe`, `website`,
  // unknown, etc.
}

/**
 * @param values
 *   Blocks.
 * @param context
 *   DID + PDS.
 * @returns
 *   Nodes.
 */
function blocks(values: ReadonlyArray<unknown>, context: Context): Array<ElementContent> {
  const results: Array<ElementContent> = []

  for (const value of values) {
    const result = block(value, context)
    if (result) results.push(result)
  }

  return results
}

function taskItem(value: lexicon.blog.pckt.block.taskItem.Main, context: Context): Element {
  const children = blocks(value.content, context)
  const checkbox = h('input', { checked: value.checked, disabled: true, type: 'checkbox' })
  const head = children.at(0)

  // See <https://github.com/syntax-tree/mdast-util-to-hast/blob/174795b/lib/handlers/list-item.js#L27>
  if (head?.type === 'element' && head.tagName === 'p') {
    head.children.unshift(checkbox, { type: 'text', value: ' ' })
  } else {
    children.unshift(h('p', [checkbox]))
  }

  return h('li', { className: ['task-list-item'] }, children)
}

function toImage(value: lexicon.blog.pckt.block.image.Main, context: Context): Element | undefined {
  // Only images stored as blobs: not `src`s elsewhere.
  if (!value.attrs.blob) return
  const locator = toBlobLocator(value.attrs.blob, context)
  const properties: Properties = { alt: value.attrs.alt ?? '' }
  const width = value.attrs.aspectRatio?.width ?? attr(value, 'naturalWidth')
  const height = value.attrs.aspectRatio?.height ?? attr(value, 'naturalHeight')

  // Like Leaflet: display at half size, which looks sharper;
  // skip implausibly small values (likely a ratio, such as `16/9`).
  if (typeof width === 'number' && typeof height === 'number' && width >= 30 && height >= 30) {
    properties.height = Math.floor(height / 2)
    properties.width = Math.floor(width / 2)
  }

  const node = h('img', properties)
  node.data = { blobCid: locator.cid, blobDid: locator.did, blobPds: locator.pds, position: {} }
  return node
}

/**
 * @param value
 *   Block.
 * @param key
 *   Field.
 * @returns
 *   Value of that field in `attrs`,
 *   which the lexicons don’t describe (or not fully).
 */
function attr(value: object, key: string): unknown {
  if ('attrs' in value && typeof value.attrs === 'object' && value.attrs) {
    return Reflect.get(value.attrs, key)
  }
}

/**
 * Turn pckt content into a hast tree.
 *
 * Only content stored inline in the record:
 * long content (in a blob) is not supported.
 *
 * Many things deliberately dropped for now.
 *
 * @param value
 *   Value.
 * @param context
 *   DID + PDS.
 * @returns
 *   Root, if there is inline content;
 *   otherwise nothing, callers can fall back to `textContent`.
 */
export function toHast(value: lexicon.blog.pckt.content.Main, context: Context): Root | undefined {
  if (!value.items) return
  return h(undefined, blocks(value.items, context))
}
