import { ListLoader } from '@adonisjs/core/ace'
import PortalBackfillHandles from '#commands/portal_backfill_handles'

/**
 * Commands of this app.
 *
 * Listed, not scanned from a folder, as Ace then imports `.js` files,
 * which only exist when built.
 */
const loader = new ListLoader([PortalBackfillHandles])

export const getCommand = loader.getCommand.bind(loader)
export const getMetaData = loader.getMetaData.bind(loader)
