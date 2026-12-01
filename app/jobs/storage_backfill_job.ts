import logger from '@adonisjs/core/services/logger'
import { exponentialBackoff, Job } from '@adonisjs/queue'
import type { DidString } from '@atproto/lex'
import jetstreamService from '#services/jetstream_service'
import storageService from '#services/storage_service'
import { PdsNotOursError } from '#utils/pds'

interface Options {
  did: DidString
}

export default class StorageBackfillJob extends Job<Options> {
  static override options = {
    retry: { backoff: exponentialBackoff(), maxRetries: 2 },
  }

  async execute(): Promise<undefined> {
    const { did } = this.payload

    try {
      await storageService.backfill(did, this.signal)
    } catch (err) {
      if (!(err instanceof PdsNotOursError)) throw err
      logger.info({ did, pds: err.pds }, 'storage: account moved to another PDS, forgetting it')
      await jetstreamService.forget(did)
    }
  }

  override async failed(err: Error): Promise<undefined> {
    const { did } = this.payload
    logger.warn({ did, err }, 'storage: cannot backfill user')
  }
}
