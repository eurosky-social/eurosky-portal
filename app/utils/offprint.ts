import type { Element, ElementContent, Root } from 'hast'
import { h } from 'hastscript'
import { sanitizeUri } from 'micromark-util-sanitize-uri'
import * as lexicon from '#lexicons/index'
import type { Context } from '#utils/blob'
import { image as toImage } from '#utils/leaflet'
import { toHast as richtext } from '#utils/richtext'

type ListItem =
  | lexicon.app.offprint.block.bulletList.ListItem
  | lexicon.app.offprint.block.orderedList.ListItem
  | lexicon.app.offprint.block.taskList.TaskItem

const allowedProtocols = /^https?$/i
const lexicons = lexicon.app.offprint.block
// Many images are larger than the lexicons allow.
const options = { strict: false }

function block(value: unknown, context: Context): ElementContent | undefined {
  const blockquote = lexicons.blockquote.$ifMatches(value)
  if (blockquote) {
    return h(
      'blockquote',
      blockquote.content.flatMap((d) => block(d, context) ?? [])
    )
  }

  const bulletList = lexicons.bulletList.$ifMatches(value)
  if (bulletList) return list('ul', bulletList.children)

  const callout = lexicons.callout.$ifMatches(value)
  if (callout) return h('blockquote', [h('p', richtext(callout.plaintext, callout.facets))])

  const codeBlock = lexicons.codeBlock.$ifMatches(value)
  if (codeBlock) {
    const { code, language } = codeBlock
    const className = language && language !== 'plaintext' ? ['language-' + language] : undefined
    return h('pre', [h('code', { className }, code)])
  }

  const heading = lexicons.heading.$ifMatches(value)
  if (heading) return h(`h${heading.level}`, richtext(heading.plaintext, heading.facets))

  if (lexicons.horizontalRule.$matches(value)) return h('hr')

  const image = lexicons.image.$ifMatches(value, options)
  if (image) return toImage(image, context)

  const imageGrid = lexicons.imageGrid.$ifMatches(value, options)
  if (imageGrid) {
    return h(
      'div',
      imageGrid.images.flatMap((d) => toImage({ ...d, image: d.blob }, context) ?? [])
    )
  }

  const orderedList = lexicons.orderedList.$ifMatches(value)
  if (orderedList) return list('ol', orderedList.children, orderedList.start)

  const taskList = lexicons.taskList.$ifMatches(value)
  if (taskList) return list('ul', taskList.children)

  const text = lexicons.text.$ifMatches(value)
  if (text) return h('p', richtext(text.plaintext, text.facets))

  const webBookmark = lexicons.webBookmark.$ifMatches(value)
  if (webBookmark) {
    const href = sanitizeUri(webBookmark.href, allowedProtocols)
    if (href) return h('p', [h('a', { href }, webBookmark.title.trim() || webBookmark.href)])
  }

  // Else: `blueskyPost`, `button`, `webEmbed`, unknown, etc.
}

function list(tagName: 'ol' | 'ul', items: ReadonlyArray<ListItem>, start?: number): Element {
  const children = items.map((item) => {
    const text = richtext(item.content.plaintext, item.content.facets)
    const nested = item.children?.length ? [list(tagName, item.children)] : []

    if ('checked' in item) {
      const checkbox = h('input', { checked: item.checked, disabled: true, type: 'checkbox' })
      return h('li', { className: ['task-list-item'] }, [
        h('p', [checkbox, ' ', ...text]),
        ...nested,
      ])
    }

    return h('li', [h('p', text), ...nested])
  })
  const className = items.some((d) => 'checked' in d) ? ['contains-task-list'] : undefined

  return h(tagName, { className, start: start === 1 ? undefined : start }, children)
}

/**
 * Turn Offprint content into a hast tree.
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
export function toHast(
  value: Partial<lexicon.app.offprint.content.Main>,
  context: Context
): Root | undefined {
  if (!Array.isArray(value.items)) return
  return h(
    undefined,
    value.items.flatMap((d) => block(d, context) ?? [])
  )
}
