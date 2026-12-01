import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { INVALID_HANDLE } from '@atproto/syntax'

async function sleep(duration: number) {
  const { promise, resolve } = Promise.withResolvers()
  setTimeout(() => {
    resolve(undefined)
  }, duration)
  return promise
}

export default class PortalBackfillHandles extends BaseCommand {
  static override commandName = 'portal:backfill-handles'
  static override description = 'Tool to backfill handles on the Account model'

  static override options: CommandOptions = {
    startApp: true,
  }

  override async run() {
    const { default: Account } = await import('#models/account')
    const { default: IdentityService } = await import('#services/identity_service')
    const { upsert } = await import('#utils/database')
    const identity = await this.app.container.make(IdentityService)

    let page = 0
    let hasMore = true
    while (hasMore) {
      const result = await Account.query()
        .whereNull('handle')
        .paginate(page + 1, 100)

      if (result.total === 0) {
        this.logger.info('Nothing to do!')
        return
      }

      this.logger.info(
        `Processing page ${result.currentPage} of ${Math.ceil(result.total / result.perPage)}, total: ${result.total}`
      )

      hasMore = result.hasMorePages

      await Promise.all(
        result.all().map(async (account) => {
          const resolved = await identity.resolveDid(account.did).catch((error: unknown) => {
            this.logger.error(`Unable to resolve handle for ${account.did}: ${error}`)
            return undefined
          })

          if (!resolved) {
            this.logger.info(`Unable to resolve handle for ${account.did}`)
          }

          let handle = resolved?.handle ?? INVALID_HANDLE

          await upsert(Account, ['did'], [{ did: account.did, handle }])
        })
      )

      await sleep(1000)
    }
  }
}
