import { BaseCommand, args } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'
import { isSupportedCollection, supportedCollections } from '#utils/activity'

async function sleep(duration: number) {
  const { promise, resolve } = Promise.withResolvers()
  setTimeout(() => {
    resolve(undefined)
  }, duration)
  return promise
}

/**
 * Backfills a collection again for every known account.
 * Use this when changing `toPreview` (in `app/utils/activity.ts`).
 */
export default class PortalResyncCollection extends BaseCommand {
  static override commandName = 'portal:resync-collection'
  static override description =
    'Tool that backfills a collection to refresh derived activity fields'

  static override options: CommandOptions = {
    startApp: true,
  }

  declare collection: string

  static {
    args.string({ description: 'Collection NSID to resync (example: `app.bsky.feed.post`)' })(
      this.prototype,
      'collection'
    )
  }

  override async run() {
    const { default: Account } = await import('#models/account')
    const { default: activityService } = await import('#services/activity_service')
    const { default: jetstreamService } = await import('#services/jetstream_service')
    const { PdsNotOursError } = await import('#utils/pds')
    const { toSqlDateTime } = await import('#utils/database')
    const { dormancyCutoff } = await import('#utils/dormancy')
    const { collection } = this

    if (!isSupportedCollection(collection)) {
      this.logger.error(
        `Cannot resync unknown collection \`${collection}\`, expected: \`${supportedCollections.join('`, `')}\``
      )
      this.exitCode = 1
      return
    }

    let page = 0
    let more = true
    let done = 0

    while (more) {
      const result = await Account.query()
        .where('lastActiveAt', '>=', toSqlDateTime(dormancyCutoff()))
        .whereNotNull('lastActivitySyncAt')
        .orderBy('did')
        .paginate(page + 1, 50)

      if (result.total === 0) {
        this.logger.info('Nothing to do!')
        return
      }

      more = result.hasMorePages
      page++

      await Promise.all(
        result.all().map(async (account) => {
          const { did } = account
          try {
            const synced = await activityService.backfillCollection(did, collection)
            if (!synced) this.logger.info(`Skipped ${did}: repo deactivated, taken down, or gone`)
          } catch (error) {
            if (error instanceof PdsNotOursError) {
              await jetstreamService.forget(did)
              this.logger.info(`Forgot ${did}: moved to \`${error.pds}\``)
            } else {
              this.logger.error(`Failed for ${did}: ${error}`)
            }
          } finally {
            done++
          }
        })
      )

      this.logger.info(`Processed ${done}/${result.total}`)
      await sleep(1000)
    }

    this.logger.success(`Done resyncing \`${collection}\``)
  }
}
