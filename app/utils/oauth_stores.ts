import type { SimpleStore } from '@atproto-labs/simple-store'
import type { NodeSavedSession, NodeSavedState } from '@atproto/oauth-client-node'
import { upsert } from '#utils/database'

/**
 * Store of atproto oauth sessions by did.
 *
 * Like `lucidSessionStore` of `@thisismissem/adonisjs-atproto-oauth`,
 * but with {@linkcode upsert}.
 */
export const sessionStore: SimpleStore<string, NodeSavedSession> = {
  async del(sub) {
    const { default: OauthSession } = await import('#models/oauth_session')
    await OauthSession.query().where('sub', sub).delete()
  },
  async get(sub) {
    const { default: OauthSession } = await import('#models/oauth_session')
    const row = await OauthSession.find(sub)
    if (!row) return
    return JSON.parse(row.value) as NodeSavedSession
  },
  async set(sub, value) {
    const { default: OauthSession } = await import('#models/oauth_session')
    await upsert(OauthSession, ['sub'], [{ sub, value: JSON.stringify(value) }])
  },
}

/**
 * Store of atproto oauth states (of authorization requests) by key.
 */
export const stateStore: SimpleStore<string, NodeSavedState> = {
  async del(key) {
    const { default: OauthState } = await import('#models/oauth_state')
    await OauthState.query().where('key', key).delete()
  },
  async get(key) {
    const { default: OauthState } = await import('#models/oauth_state')
    const row = await OauthState.find(key)
    if (!row) return
    return JSON.parse(row.value) as NodeSavedState
  },
  async set(key, value) {
    const { default: OauthState } = await import('#models/oauth_state')
    await upsert(OauthState, ['key'], [{ key, value: JSON.stringify(value) }])
  },
}
