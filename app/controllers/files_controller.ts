import type { HttpContext } from '@adonisjs/core/http'
import storageService from '#services/storage_service'
import { filesQueryValidator } from '#validators/files'

/**
 * Get needed data and show the files page.
 */
export default class FilesController {
  /**
   * Gets a page of a user’s blobs from the PDS, and renders the files page.
   */
  async show({ auth, inertia, request }: HttpContext) {
    const { did } = auth.getUserOrFail()
    const { after } = await request.validateUsing(filesQueryValidator)
    const result = await storageService.getStorage({ after, did })

    if (result.state !== 'ready') {
      return inertia.render('files/show', { did, state: inertia.always(result.state) })
    }

    const props = {
      // Pages are appended on the client.
      blobs: inertia.merge(result.blobs).matchOn('cid'),
      did,
      next: inertia.always(result.next),
      pds: result.pds,
      state: inertia.always(result.state),
    }
    return inertia.render('files/show', props)
  }
}
