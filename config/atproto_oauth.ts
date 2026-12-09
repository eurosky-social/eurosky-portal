import { defineConfig } from '@thisismissem/adonisjs-atproto-oauth'
import { brand } from '#shared/brand'
import env from '#start/env'
import { favoriteScope, importScopes, loginScopes } from '#utils/oauth'
import { sessionStore, stateStore } from '#utils/oauth_stores'

export default defineConfig({
  publicUrl: env.get('APP_URL'),
  metadata: {
    client_name: brand.productTitle,
    client_uri: new URL('/', env.get('APP_URL')).toString(),
    // All scopes ever requested;
    // logging in only asks for `loginScopes`,
    // more are requested when needed.
    scope: [favoriteScope, ...importScopes, ...loginScopes].join(' '),
    // logo_uri: 'https://my-app.com/logo.png',
    tos_uri: new URL('/legal/terms', env.get('APP_URL')).toString(),
    policy_uri: new URL('/legal/privacy', env.get('APP_URL')).toString(),
    // Not `/oauth/callback`: `/oauth/*` is the PDS, on the same host.
    redirect_uris: ['/auth/callback'],
  },

  // For a confidential client, set this environment variable:
  // Empty values are ignored
  jwks: [env.get('ATPROTO_OAUTH_JWT_PRIVATE_KEY')],
  // Stores of OAuth states and sessions, which wait for other processes:
  stores: { sessions: sessionStore, states: stateStore },
})
