import type { Nodes } from 'hast'
import { useEffect, useState } from 'react'
import { visit, EXIT } from 'unist-util-visit'
import { createWorkerTask } from '~/utils/worker_task'
import type { WorkerRequest } from '~/workers/highlight_worker'

interface Result {
  highlighted: Nodes
  tree: Nodes
}

const highlight = createWorkerTask<WorkerRequest>(
  // Note: `URL` has to be literal as an argument for Vite to resolve it
  // correctly; can’t be a separate variable.
  () => new Worker(new URL('../workers/highlight_worker.ts', import.meta.url), { type: 'module' }),
  10_000
)

/**
 * Highlight code in a tree on demand.
 * Only loads a worker if there is code tagged with a programming language.
 *
 * @param tree
 *   Tree.
 * @returns
 *   The given tree at first (and if highlighting fails),
 *   the highlighted tree when ready.
 */
export function useHighlight<T extends Nodes | undefined>(tree: T): Nodes | T {
  const [result, setResult] = useState<Result>()

  useEffect(() => {
    if (!tree) return

    let highlightable = false

    visit(tree, 'element', function (node) {
      if (
        node.tagName === 'code' &&
        (node.properties.className || []).some((d) => d.startsWith('language-'))
      ) {
        highlightable = true
        return EXIT
      }
    })

    if (!highlightable) return

    let ignore = false
    highlight({ tree }).then(function (highlighted) {
      if (highlighted && !ignore) setResult({ highlighted, tree })
    })

    return () => {
      ignore = true
    }
  }, [tree])

  return result && result.tree === tree ? result.highlighted : tree
}
