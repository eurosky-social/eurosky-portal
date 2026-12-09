import cache from '@adonisjs/cache/services/main'
import logger from '@adonisjs/core/services/logger'
import { type DidString, XrpcResponseError } from '@atproto/lex'
import * as lexicon from '#lexicons/index'
import { type BlobLocator, toBlobLocator } from '#utils/blob'
import { localPdsClient } from '#utils/pds'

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
   *   Profile.
   */
  async getProfile(did: DidString): Promise<ProfileRecord> {
    try {
      return await cache.getOrSet({
        factory: () => this.#getProfile(did),
        grace: '10m',
        key: `profile-record:${did}`,
        ttl: '10m',
      })
    } catch (err) {
      logger.warn({ did, err }, 'profile: cannot fetch profile')
      return { avatar: undefined, displayName: undefined }
    }
  }

  /**
   * Get a profile.
   *
   * @param did
   *   DID.
   * @returns
   *   Profile.
   */
  async #getProfile(did: DidString): Promise<ProfileRecord> {
    const { client, pds } = localPdsClient()
    const value = await client
      .getRecord('app.bsky.actor.profile', 'self', { repo: did, signal: AbortSignal.timeout(1000) })
      .then(
        (response) => response.body.value,
        (err: unknown): undefined => {
          if (err instanceof XrpcResponseError && err.error === 'RecordNotFound') return
          throw err
        }
      )
    const profile = lexicon.app.bsky.actor.profile.$ifMatches(value)

    return {
      avatar: profile?.avatar ? toBlobLocator(profile.avatar, { did, pds }) : undefined,
      displayName: profile?.displayName || undefined,
    }
  }
}
