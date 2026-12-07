import type { ElementContent, Element, Properties, Root } from 'hast'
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
    return {
      type: 'element',
      tagName: 'blockquote',
      properties: {},
      children: blocks(blockquote.content, context),
    }
  }

  const codeBlock = lexicon.blog.pckt.block.codeBlock.$ifMatches(value)
  if (codeBlock) {
    const language = codeBlock.language ?? attr(codeBlock, 'language')
    return {
      type: 'element',
      tagName: 'pre',
      properties: {},
      children: [
        {
          type: 'element',
          tagName: 'code',
          properties:
            typeof language === 'string' && language ? { className: ['language-' + language] } : {},
          children: [{ type: 'text', value: codeBlock.plaintext }],
        },
      ],
    }
  }

  const heading = lexicon.blog.pckt.block.heading.$ifMatches(value)
  if (heading) {
    return {
      type: 'element',
      tagName: `h${Math.min(Math.max(heading.level ?? 1, 1), 6)}`,
      properties: {},
      children: richtext(heading.plaintext, heading.facets),
    }
  }

  if (lexicon.blog.pckt.block.horizontalRule.$ifMatches(value)) {
    return { type: 'element', tagName: 'hr', properties: {}, children: [] }
  }

  const image = lexicon.blog.pckt.block.image.$ifMatches(value)
  if (image) return toImage(image, context)

  const orderedList = lexicon.blog.pckt.block.orderedList.$ifMatches(value)
  const list = orderedList ?? lexicon.blog.pckt.block.bulletList.$ifMatches(value)
  if (list) {
    const start = orderedList ? (orderedList.start ?? attr(orderedList, 'start')) : undefined
    return {
      type: 'element',
      tagName: orderedList ? 'ol' : 'ul',
      properties: typeof start === 'number' && start !== 1 ? { start } : {},
      children: list.content.map((item): Element => ({
        type: 'element',
        tagName: 'li',
        properties: {},
        children: blocks(item.content, context),
      })),
    }
  }

  const table = lexicon.blog.pckt.block.table.$ifMatches(value)
  if (table) {
    return {
      type: 'element',
      tagName: 'table',
      properties: {},
      children: [
        {
          type: 'element',
          tagName: 'tbody',
          properties: {},
          children: table.content.map((row): Element => ({
            type: 'element',
            tagName: 'tr',
            properties: {},
            children: row.content.flatMap((value): Array<Element> => {
              // Cells contain blocks (paragraphs), as in HTML; not inline content.
              const header = lexicon.blog.pckt.block.tableHeader.$ifMatches(value)
              const cell = header ?? lexicon.blog.pckt.block.tableCell.$ifMatches(value)
              if (!cell) return []
              const colSpan = cell.colspan ?? attr(cell, 'colspan')
              const rowSpan = cell.rowspan ?? attr(cell, 'rowspan')
              return [
                {
                  type: 'element',
                  tagName: header ? 'th' : 'td',
                  properties: {
                    colSpan: typeof colSpan === 'number' ? colSpan : undefined,
                    rowSpan: typeof rowSpan === 'number' ? rowSpan : undefined,
                  },
                  children: blocks(cell.content, context),
                },
              ]
            }),
          })),
        },
      ],
    }
  }

  const taskList = lexicon.blog.pckt.block.taskList.$ifMatches(value)
  if (taskList) {
    return {
      type: 'element',
      tagName: 'ul',
      properties: { className: ['contains-task-list'] },
      children: taskList.content.map((item) => taskItem(item, context)),
    }
  }

  const text = lexicon.blog.pckt.block.text.$ifMatches(value)
  if (text) {
    return {
      type: 'element',
      tagName: 'p',
      properties: {},
      children: richtext(text.plaintext, text.facets),
    }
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
  const checkbox: Element = {
    type: 'element',
    tagName: 'input',
    properties: { checked: value.checked, disabled: true, type: 'checkbox' },
    children: [],
  }
  const head = children.at(0)

  // See <https://github.com/syntax-tree/mdast-util-to-hast/blob/174795b/lib/handlers/list-item.js#L27>
  if (head?.type === 'element' && head.tagName === 'p') {
    head.children.unshift(checkbox, { type: 'text', value: ' ' })
  } else {
    children.unshift({ type: 'element', tagName: 'p', properties: {}, children: [checkbox] })
  }

  return {
    type: 'element',
    tagName: 'li',
    properties: { className: ['task-list-item'] },
    children,
  }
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

  return {
    type: 'element',
    tagName: 'img',
    properties,
    data: { blobCid: locator.cid, blobDid: locator.did, blobPds: locator.pds, position: {} },
    children: [],
  }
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
  return { type: 'root', children: blocks(value.items, context) }
}
