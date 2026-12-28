import type { Nodes } from 'hast'
import { useEffect, useState } from 'react'
import { useHighlight } from '~/utils/use_highlight'
import { createWorkerTask } from '~/utils/worker_task'
import type { WorkerRequest } from '~/workers/markdown_worker'

interface ResultError {
  type: 'error'
}

interface ResultLoading {
  type: 'loading'
}

interface ResultReady {
  tree: Nodes | undefined
  type: 'ready'
}

type Result = ResultError | ResultLoading | ResultReady

const parse = createWorkerTask<WorkerRequest>(
  // Note: `URL` has to be literal as an argument for Vite to resolve it
  // correctly; can’t be a separate variable.
  () => new Worker(new URL('../workers/markdown_worker.ts', import.meta.url), { type: 'module' }),
  1000
)

/**
 * Turn potentially dangerous markdown strings into a safe hast tree.
 *
 * See `markdown_worker.ts` for most of the actual markdown processing code.
 * Code here deals with the worker from the outside.
 * Code is highlighted afterwards (see `use_highlight.ts`).
 *
 * #### Safety
 *
 * * input capped at `8192` characters
 * * visible output capped at `4096` characters
 * * no html in the input (no `allowDangerousHtml` passed to `mdast-util-from-markdown`)
 * * nothing that GH does not allow (`hast-util-sanitize`)
 * * work done in a web worker, so no blocking, plus termination
 *
 * @param value
 *   Markdown.
 * @returns
 *   Result.
 */
export function useMarkdown(value: string | undefined): Result {
  const [previousValue, setPreviousValue] = useState(value)
  const [result, setResult] = useState(() => initialResult(value))
  const tree = useHighlight(result.type === 'ready' ? result.tree : undefined)

  if (value !== previousValue) {
    setPreviousValue(value)
    setResult(initialResult(value))
  }

  useEffect(() => {
    if (!value) return

    let ignore = false
    parse({ value }).then(function (tree) {
      if (!ignore) setResult(tree ? { tree, type: 'ready' } : { type: 'error' })
    })

    return () => {
      ignore = true
    }
  }, [value])

  return result.type === 'ready' ? { tree, type: 'ready' } : result
}

function initialResult(value: string | undefined): Result {
  return value ? { type: 'loading' } : { tree: undefined, type: 'ready' }
}
