/// <reference lib="webworker" />
import { createStarryNight } from '@wooorm/starry-night'
import type { Nodes } from 'hast'
import onigurumaUrl from 'vscode-oniguruma/release/onig.wasm?url'
import { grammars, highlight } from '~/utils/highlight'
import type { WorkerResponse } from '~/utils/worker_task'

export interface WorkerRequest {
  tree: Nodes
}

const starryNightPromise = createStarryNight(grammars, {
  getOnigurumaUrlFetch: () => new URL(onigurumaUrl, self.location.href),
})

self.onmessage = onmessage

/**
 * @param event
 *   Message event.
 * @returns
 *   Nothing.
 */
async function onmessage(event: MessageEvent<WorkerRequest>): Promise<void> {
  const { tree } = event.data
  let response: WorkerResponse

  try {
    highlight(tree, await starryNightPromise)
    response = { tree, type: 'success' }
  } catch {
    response = { type: 'error' }
  }

  event.ports[0]?.postMessage(response)
}
