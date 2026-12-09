import logger from '@adonisjs/core/services/logger'
import type { DidString } from '@atproto/lex'
import * as lexicon from '#lexicons/index'
import type { Jsonify } from '#shared/json'
import { normalizeMimeType, mediaType } from '#shared/mime'
import type { StorageCategory } from '#shared/storage'
import { localPdsClient, pdsInternalUrl } from '#utils/pds'

/**
 * Blobs to return per page.
 * Multiple of `4` so they somewhat fit the grid on a big screen.
 */
const pageSize = 48

/**
 * Concurrent `HEAD` requests.
 */
const headConcurrency = 12

/**
 * Max length of a MIME type;
 * just to be sure.
 */
const maxContentTypeSize = 255

/**
 * Configuration.
 */
export interface GetStorageOptions {
  /**
   * Cursor from a previous page (`next`).
   */
  after?: string | undefined

  /**
   * DID.
   */
  did: DidString
}

/**
 * Ready.
 */
export interface GetStorageReadyResult {
  /**
   * Page of blobs.
   */
  blobs: Array<StorageBlobRow>

  /**
   * Cursor for the next page, if there is one.
   * `null` instead of `undefined` for `JSON.stringify` with Inertia.
   */
  next: string | null

  /**
   * PDS that hosts the blobs (public URL).
   */
  pds: string

  /**
   * Kind.
   */
  state: 'ready'
}

/**
 * Failed: cannot list blobs on the PDS.
 */
export interface GetStorageFailedResult {
  /**
   * Kind.
   */
  state: 'failed'
}

/**
 * Result.
 */
export type GetStorageResult = GetStorageFailedResult | GetStorageReadyResult

/**
 * Blob.
 */
export interface StorageBlobRow {
  /**
   * Category.
   */
  category: StorageCategory

  /**
   * CID.
   */
  cid: string

  /**
   * MIME type when known.
   */
  mimeType: string | undefined

  /**
   * Size in bytes.
   */
  size: number
}

/**
 * List the files (blobs) in the repos of people on the colocated PDS,
 * live: nothing is stored.
 */
export class StorageService {
  /**
   * Get a page of blobs, in the order of the PDS.
   *
   * @param options
   *   Configuration (required).
   * @returns
   *   Promise that resolves to the result.
   */
  async getStorage(options: GetStorageOptions): Promise<Jsonify<GetStorageResult>> {
    const { after, did } = options
    const { client, pds } = localPdsClient()
    let cids: Array<string>
    let cursor: string | undefined

    try {
      const response = await client.xrpc(lexicon.com.atproto.sync.listBlobs.main, {
        params: { cursor: after, did, limit: pageSize },
        signal: AbortSignal.timeout(10_000),
      })
      cids = response.body.cids.slice(0, pageSize)
      cursor = response.body.cursor
    } catch (err) {
      logger.warn({ did, err }, 'storage: cannot list blobs')
      return { state: 'failed' }
    }

    const blobs: Array<StorageBlobRow> = []

    for (let index = 0; index < cids.length; index += headConcurrency) {
      const results = await Promise.all(
        cids.slice(index, index + headConcurrency).map((cid) =>
          this.#blob(did, cid).catch((err: unknown): undefined => {
            logger.warn({ cid, did, err }, 'storage: cannot get blob metadata')
          })
        )
      )
      for (const blob of results) if (blob) blobs.push(blob)
    }

    return {
      blobs,
      next: cursor && cids.length === pageSize ? cursor : null,
      pds,
      state: 'ready',
    }
  }

  /**
   * `HEAD` a blob to get its metadata w/o downloading it.
   *
   * @param did
   *   DID.
   * @param cid
   *   Blob CID.
   * @returns
   *   Promise that resolves to the blob, or `undefined` when not found.
   */
  async #blob(did: DidString, cid: string): Promise<StorageBlobRow | undefined> {
    const url = new URL(`/xrpc/${lexicon.com.atproto.sync.getBlob.$nsid}`, pdsInternalUrl())
    url.searchParams.set('did', did)
    url.searchParams.set('cid', cid)

    const response = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000) })

    // Gone in the meantime.
    if (response.status >= 400 && response.status < 500) return

    if (!response.ok) {
      throw new Error(`Cannot get blob metadata: HTTP ${response.status}`)
    }

    const contentType = response.headers.get('content-type')
    const contentLength = response.headers.get('content-length') ?? ''
    const mimeType =
      contentType && contentType.length <= maxContentTypeSize ? contentType : undefined
    const contentLengthNumber = /^\d+$/.test(contentLength) ? Number(contentLength) : 0
    const size = Number.isSafeInteger(contentLengthNumber) ? contentLengthNumber : 0

    return { category: mediaType(normalizeMimeType(mimeType)), cid, mimeType, size }
  }
}

export default new StorageService()
