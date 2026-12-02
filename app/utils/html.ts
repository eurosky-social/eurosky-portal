import type { ElementContent } from 'hast'
import { fromHtml } from 'hast-util-from-html'
import { sanitize } from 'hast-util-sanitize'
import { truncate } from 'hast-util-truncate'
import { visit } from 'unist-util-visit'
import type { Jsonify } from '#shared/json'

/**
 * @param value
 *   HTML, from others.
 * @returns
 *   Safe and small content.
 */
export function htmlToHast(value: string): Jsonify<Array<ElementContent>> {
  const tree = truncate(sanitize(fromHtml(value, { fragment: true })), {
    ellipsis: '…',
    size: 4096,
  })
  // Not needed in the browser.
  visit(tree, function (node) {
    delete node.position
  })
  return tree.type === 'root' ? tree.children.filter((d) => d.type !== 'doctype') : []
}
