import cache from '@adonisjs/cache/services/main'
import logger from '@adonisjs/core/services/logger'
import type { DidString } from '@atproto/lex'
import * as lexicon from '#lexicons/index'
import { type BlobLocator, toBlobLocator } from '#utils/blob'
import { pdsClient } from '#utils/pds'

/**
 * Profile of someone, from their own record.
 */
export type ProfileRecord = {
  /**
   * Avatar, on their PDS.
   */
  avatar: BlobLocator | undefined

  /**
   * Display name.
   */
  displayName: string | undefined
}

/**
 * Read profiles (`app.bsky.actor.profile`) from the PDS of people;
 * without an app view, so only what people wrote themselves,
 * and only from our PDS.
 */
export class ProfileService {
  /**
   * Get a profile with cache.
   *
   * @param did
   *   DID.
   * @returns
   *   Profile, if there is one.
   */
  async getProfile(did: DidString): Promise<ProfileRecord | undefined> {
    return cache.getOrSet({
      factory: (ctx) => this.#getProfile(did).then((d) => d ?? ctx.skip()),
      grace: '10m',
      key: `profile-record:${did}`,
      ttl: '10m',
    })
  }

  /**
   * Get a profile.
   *
   * @param did
   *   DID.
   * @returns
   *   Profile, if there is one.
   */
  async #getProfile(did: DidString): Promise<ProfileRecord | undefined> {
    try {
      const { client, pds } = await pdsClient(did)
      const response = await client.getRecord('app.bsky.actor.profile', 'self', {
        repo: did,
        signal: AbortSignal.timeout(1000),
      })
      const profile = lexicon.app.bsky.actor.profile.$ifMatches(response.body.value)
      if (!profile) return

      return {
        avatar: profile.avatar ? toBlobLocator(profile.avatar, { did, pds }) : undefined,
        displayName: profile.displayName || undefined,
      }
    } catch (err) {
      // No profile, PDS not ours, too slow, etc.
      logger.warn({ did, err }, 'profile: cannot fetch profile')
    }
  }
}
