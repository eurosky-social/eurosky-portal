import { AtprotoUser } from '@thisismissem/adonisjs-atproto-oauth'

import Account from '#models/account'

AtprotoUser.getter('authorizationServer', function (this: AtprotoUser) {
  return this.session.server.issuer
})

AtprotoUser.macro('getAccount', async function getAccount(this: AtprotoUser) {
  return Account.findOrFail(this.did)
})

declare module '@thisismissem/adonisjs-atproto-oauth' {
  interface AtprotoUser {
    getAccount(): Promise<Account>
    get authorizationServer(): string
  }
}
