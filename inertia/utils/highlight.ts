import { common, type createStarryNight } from '@wooorm/starry-night'
import sourceTsx from '@wooorm/starry-night/source.tsx'
import textTex from '@wooorm/starry-night/text.tex'
import textTexLatex from '@wooorm/starry-night/text.tex.latex'
import type { ElementContent, Nodes } from 'hast'
import { toString } from 'hast-util-to-string'
import { visit } from 'unist-util-visit'

type StarryNight = Awaited<ReturnType<typeof createStarryNight>>

export const grammars = [...common, sourceTsx, textTex, textTexLatex]

const prefix = 'language-'

/**
 * Highlight code in a tree.
 *
 * @param tree
 *   Tree.
 * @param starryNight
 *   Highlighter.
 * @returns
 *   Nothing.
 */
export function highlight(tree: Nodes, starryNight: StarryNight): void {
  visit(tree, 'element', function (node) {
    if (node.tagName !== 'code') return
    if (!node.properties.className) return
    const className = node.properties.className.find(function (d) {
      return d.startsWith(prefix)
    })
    if (!className) return
    const scope = starryNight.flagToScope(className.slice(prefix.length))
    if (!scope) return
    const fragment = starryNight.highlight(toString(node), scope)
    node.children = fragment.children as Array<ElementContent>
  })
}
