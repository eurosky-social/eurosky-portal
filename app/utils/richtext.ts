import type { ElementContent } from 'hast'
import { findAndReplace } from 'hast-util-find-and-replace'
import { h } from 'hastscript'
import { sanitizeUri } from 'micromark-util-sanitize-uri'
import { segment } from '#utils/facets'

interface Facet {
  features: ReadonlyArray<{ $type?: string | undefined; uri?: string | undefined }>
  index: { byteEnd: number; byteStart: number }
}

const allowedProtocols = /^https?$/i

const tagNames = new Map([
  ['bold', 'strong'],
  ['code', 'code'],
  ['highlight', 'mark'],
  ['italic', 'em'],
  ['link', 'a'],
  ['strikethrough', 'del'],
  ['underline', 'u'],
])

function toTagName(feature: Facet['features'][number]): string | undefined {
  return tagNames.get(feature.$type?.split('#')[1] ?? '')
}

function segmentToHast(text: string, facets: ReadonlyArray<Facet>): ElementContent {
  let node: ElementContent = { type: 'text', value: text }
  let linked = false

  for (const feature of facets.flatMap((facet) => facet.features)) {
    const tagName = toTagName(feature)

    if (tagName === 'a') {
      const href = sanitizeUri(feature.uri, allowedProtocols)
      if (href && !linked) {
        node = h('a', { href }, [node])
        linked = true
      }
    } else if (tagName) {
      node = h(tagName, [node])
    }
  }

  return node
}

/**
 * Turn richtext of Leaflet, Offprint, or pckt into hast.
 *
 * Their facets are the same, other than their namespaces.
 *
 * @param text
 *   Value.
 * @param facets
 *   Facets.
 * @returns
 *   Nodes.
 */
export function toHast(
  text: string,
  facets: ReadonlyArray<Facet> | undefined
): Array<ElementContent> {
  const relevant = (facets ?? []).filter((facet) => facet.features.some(toTagName))
  const children = segment(text, relevant).map((d) => segmentToHast(d.text, d.facets))
  const root = h('div', children)
  findAndReplace(root, [/\r?\n|\r/g, () => h('br')])
  return root.children
}
