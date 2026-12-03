import type { HttpContext } from '@adonisjs/core/http'
import { AtStoreService } from '#services/atstore_service'
import AppsTransformer from '#transformers/apps_transformer'
import { getLastAccounts } from '#utils/last_accounts'

export default class HomeController {
  async show({ inertia, request }: HttpContext) {
    const atstore = new AtStoreService()
    const apps = await atstore.getApps()

    return inertia.render('home', {
      ...new AppsTransformer({ apps }).toObject(),
      returning: getLastAccounts(request).length > 0,
    })
  }
}
