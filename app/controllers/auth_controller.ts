import { INVALID_HANDLE } from '@atproto/syntax'
import type { HttpContext } from '@adonisjs/core/http'
import Account from '#models/account'
import { ProfileService } from '#services/profile_service'
import env from '#start/env'
import { forgetAccount, getLastAccounts } from '#utils/last_accounts'

export default class AuthController {
  #profiles = new ProfileService()

  async login({ inertia, request }: HttpContext) {
    const dids = getLastAccounts(request)
    const accounts = dids.length > 0 ? await Account.query().whereIn('did', dids) : []
    const known = dids.flatMap(function (did) {
      const account = accounts.find((d) => d.did === did)
      return account?.handle && account.handle !== INVALID_HANDLE
        ? [{ did, handle: account.handle }]
        : []
    })
    const lastAccounts = await Promise.all(
      known.map(async (account) => {
        const profile = await this.#profiles.getProfile(account.did)
        return { ...account, avatar: profile?.avatar, displayName: profile?.displayName }
      })
    )

    return inertia.render('login', {
      lastAccounts,
      migrationUrl: env.get('MIGRATION_SERVICE'),
    })
  }

  /**
   * Stop offering an account on this device.
   */
  async forget({ params, request, response }: HttpContext) {
    forgetAccount({ request, response }, String(params.did))
    return response.redirect().toRoute('auth.login')
  }
}
