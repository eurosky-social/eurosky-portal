import assert from 'node:assert/strict'
import test from 'node:test'
import { h } from 'hastscript'
import { createWorkerTask } from '../../../inertia/utils/worker_task.ts'

/**
 * Worker that answers `ok`, fails on `error`, and hangs on anything else.
 */
class FakeWorker extends EventTarget {
  terminated = false

  postMessage(request: string, ports: Array<MessagePort>): void {
    if (request === 'ok') ports[0]?.postMessage({ tree: h('p'), type: 'success' })
    if (request === 'error') ports[0]?.postMessage({ type: 'error' })
  }

  terminate(): void {
    this.terminated = true
  }
}

test('createWorkerTask', function () {
  test('should share a worker', async function () {
    const workers: Array<FakeWorker> = []
    const run = createWorkerTask<string>(function () {
      const worker = new FakeWorker()
      workers.push(worker)
      return worker as unknown as Worker
    }, 1000)

    assert.deepEqual(await Promise.all([run('ok'), run('ok')]), [h('p'), h('p')])
    assert.equal(workers.length, 1)
  })

  test('should replace a worker that fails', async function () {
    const workers: Array<FakeWorker> = []
    const run = createWorkerTask<string>(function () {
      const worker = new FakeWorker()
      workers.push(worker)
      return worker as unknown as Worker
    }, 1000)

    assert.equal(await run('error'), undefined)
    assert.deepEqual(await run('ok'), h('p'))
    assert.deepEqual(
      workers.map((worker) => worker.terminated),
      [true, false]
    )
  })

  test('should replace a worker that is too slow', async function () {
    const workers: Array<FakeWorker> = []
    const run = createWorkerTask<string>(function () {
      const worker = new FakeWorker()
      workers.push(worker)
      return worker as unknown as Worker
    }, 10)

    assert.equal(await run('hang'), undefined)
    assert.deepEqual(await run('ok'), h('p'))
    assert.deepEqual(
      workers.map((worker) => worker.terminated),
      [true, false]
    )
  })
})
