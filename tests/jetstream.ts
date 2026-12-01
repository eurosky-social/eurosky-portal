import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { JetstreamEvent, OptionsUpdatePayload } from '@atcute/jetstream'
import { type WebSocket, WebSocketServer } from 'ws'

/**
 * Connection to the fake Jetstream.
 */
interface Connection {
  /**
   * Cursor asked for, if any.
   */
  cursor: number | undefined

  /**
   * Options last sent (`options_update`), if any.
   */
  options: OptionsUpdatePayload | undefined
}

/**
 * Fake Jetstream: accepts subscriptions, records what they ask for,
 * and sends them events.
 */
export class FakeJetstream {
  /**
   * Connections, oldest first.
   */
  connections: Array<Connection> = []

  #server: WebSocketServer
  #sockets = new Set<WebSocket>()
  #waiters = new Set<(value: undefined) => void>()

  /**
   * Start a fake Jetstream on a free port.
   *
   * @returns
   *   Promise that resolves to the started fake Jetstream.
   */
  static async start(): Promise<FakeJetstream> {
    const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
    await once(server, 'listening')
    return new FakeJetstream(server)
  }

  /**
   * @param server
   *   Listening server.
   */
  private constructor(server: WebSocketServer) {
    this.#server = server

    server.on('connection', (socket, request) => {
      const cursor = new URL(request.url ?? '/', 'ws://localhost').searchParams.get('cursor')
      const connection: Connection = {
        cursor: cursor ? Number(cursor) : undefined,
        options: undefined,
      }

      this.connections.push(connection)
      this.#sockets.add(socket)

      socket.on('close', () => {
        this.#sockets.delete(socket)
      })
      socket.on('message', (data) => {
        const message = JSON.parse(String(data)) as {
          payload: OptionsUpdatePayload
          type: 'options_update'
        }
        if (message.type === 'options_update') connection.options = message.payload
        this.#changed()
      })

      this.#changed()
    })
  }

  /**
   * URL to subscribe to.
   *
   * @returns
   *   URL.
   */
  get url(): string {
    const { port } = this.#server.address() as AddressInfo
    return `ws://127.0.0.1:${port}`
  }

  /**
   * Stop.
   *
   * @returns
   *   Promise that resolves when stopped.
   */
  async close(): Promise<undefined> {
    for (const socket of this.#sockets) socket.terminate()
    this.#server.close()
    await once(this.#server, 'close')
  }

  /**
   * Send an event to everyone connected.
   *
   * @param event
   *   Event.
   * @returns
   *   Nothing.
   */
  send(event: JetstreamEvent): undefined {
    const data = JSON.stringify(event)
    for (const socket of this.#sockets) socket.send(data)
  }

  /**
   * Wait until the latest connection asks for certain DIDs.
   *
   * @param check
   *   Check the DIDs it asks for.
   * @returns
   *   Promise that resolves to that connection.
   */
  async waitForDids(check: (dids: ReadonlyArray<string>) => boolean): Promise<Connection> {
    while (true) {
      const connection = this.connections.at(-1)
      const dids = connection?.options?.wantedDids
      if (connection && dids && check(dids)) return connection
      await new Promise<undefined>((resolve) => {
        this.#waiters.add(resolve)
      })
    }
  }

  /**
   * Wake up those waiting.
   *
   * @returns
   *   Nothing.
   */
  #changed(): undefined {
    const waiters = [...this.#waiters]
    this.#waiters.clear()
    for (const waiter of waiters) waiter(undefined)
  }
}
