import type { Nodes } from 'hast'

interface ResponseError {
  type: 'error'
}

interface ResponseSuccess {
  tree: Nodes
  type: 'success'
}

/**
 * What workers answer with, on the port that they get with a request.
 */
export type WorkerResponse = ResponseError | ResponseSuccess

/**
 * Share one worker between tasks that yield a tree.
 *
 * The worker is created for the first task and then kept.
 * It is replaced if it fails or is too slow.
 *
 * @param createWorker
 *   Create a worker.
 * @param timeout
 *   Max time for a task, including loading the worker.
 * @returns
 *   Run a task; resolves to a tree, or to nothing if that failed.
 */
export function createWorkerTask<Request>(
  createWorker: () => Worker,
  timeout: number
): (request: Request) => Promise<Nodes | undefined> {
  let shared: Worker | undefined

  return function (request) {
    return new Promise(function (resolve) {
      const worker = (shared ??= createWorker())
      const { port1, port2 } = new MessageChannel()
      const timeoutId = setTimeout(finish, timeout)

      worker.addEventListener('error', onerror)
      port1.onmessage = onmessage
      worker.postMessage(request, [port2])

      function finish(tree?: Nodes): void {
        clearTimeout(timeoutId)
        port1.close()
        worker.removeEventListener('error', onerror)

        if (!tree) {
          worker.terminate()
          if (shared === worker) shared = undefined
        }

        resolve(tree)
      }

      function onerror(): void {
        finish()
      }

      function onmessage(event: MessageEvent<WorkerResponse>): void {
        finish(event.data.type === 'success' ? event.data.tree : undefined)
      }
    })
  }
}
