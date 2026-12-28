import type { ElementContent } from 'hast'
import { findAndReplace } from 'hast-util-find-and-replace'
import { h } from 'hastscript'
import { sanitizeUri } from 'micromark-util-sanitize-uri'
import * as lexicon from '#lexicons/index'
import { segment } from '#utils/facets'

const allowedProtocols = /^https?$/i

function predicate(feature: lexicon.pub.leaflet.richtext.facet.Main['features'][number]): boolean {
  return (
    lexicon.pub.leaflet.richtext.facet.bold.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.code.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.highlight.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.italic.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.link.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.strikethrough.isTypeOf(feature) ||
    lexicon.pub.leaflet.richtext.facet.underline.isTypeOf(feature)
  )
}

function segmentToHast(
  text: string,
  facets: ReadonlyArray<lexicon.pub.leaflet.richtext.facet.Main>
): ElementContent {
  let node: ElementContent = { type: 'text', value: text }
  let linked = false

  for (const facet of facets) {
    for (const feature of facet.features) {
      if (lexicon.pub.leaflet.richtext.facet.bold.isTypeOf(feature)) {
        node = h('strong', [node])
      } else if (lexicon.pub.leaflet.richtext.facet.code.isTypeOf(feature)) {
        node = h('code', [node])
      } else if (lexicon.pub.leaflet.richtext.facet.highlight.isTypeOf(feature)) {
        node = h('mark', [node])
      } else if (lexicon.pub.leaflet.richtext.facet.italic.isTypeOf(feature)) {
        node = h('em', [node])
      } else if (lexicon.pub.leaflet.richtext.facet.link.isTypeOf(feature)) {
        const href = sanitizeUri(feature.uri, allowedProtocols)
        if (href && !linked) {
          node = h('a', { href }, [node])
          linked = true
        }
      } else if (lexicon.pub.leaflet.richtext.facet.strikethrough.isTypeOf(feature)) {
        node = h('del', [node])
      } else if (lexicon.pub.leaflet.richtext.facet.underline.isTypeOf(feature)) {
        node = h('u', [node])
      }
      // Else: atMention, didMention, footnote, id, unknown.
    }
  }

  return node
}

/**
 * Turn leaflet richtext into hast.
 *
 * @param text
 *   Value.
 * @param facets
 *   Facets.
 * @returns
 *   Root.
 */
export function toHast(
  text: string,
  facets: ReadonlyArray<lexicon.pub.leaflet.richtext.facet.Main> | undefined
): Array<ElementContent> {
  const relevant = (facets ?? []).filter((facet) => facet.features.some(predicate))
  const children = segment(text, relevant).map((d) => segmentToHast(d.text, d.facets))
  const root = h('div', children)
  findAndReplace(root, [/\r?\n|\r/g, () => h('br')])
  return root.children
}
