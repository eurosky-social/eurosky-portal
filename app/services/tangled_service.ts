import cache from '@adonisjs/cache/services/main'
import logger from '@adonisjs/core/services/logger'
import type { DidString } from '@atproto/lex'
import * as lexicon from '#lexicons/index'
import { pdsClient } from '#utils/pds'

/**
 * Repository on Tangled.
 */
export type TangledRepo = {
  /**
   * Description.
   */
  description: string | undefined

  /**
   * Name.
   */
  name: string
}

/**
 * Read Tangled repositories: they have their own DIDs, with a manifest
 * (`org.tangled.repo.manifest`) on their knot.
 */
export class TangledService {
  /**
   * Get a repository with cache.
   *
   * @param did
   *   DID of the repository.
   * @returns
   *   Repository, if it can be fetched.
   */
  async getRepo(did: DidString): Promise<TangledRepo | undefined> {
    try {
      return await cache.getOrSet({
        factory: () => this.#getRepo(did),
        grace: '10m',
        key: `tangled-repo:${did}`,
        ttl: '10m',
      })
    } catch (err) {
      // Removed, knot down, etc.
      logger.warn({ did, err }, 'tangled: cannot fetch repository')
    }
  }

  /**
   * Get a repository.
   *
   * @param did
   *   DID of the repository.
   * @returns
   *   Repository.
   */
  async #getRepo(did: DidString): Promise<TangledRepo> {
    const { client } = await pdsClient(did, { allowUnknownPds: true })
    const response = await client.getRecord('org.tangled.repo.manifest', 'self', {
      repo: did,
      signal: AbortSignal.timeout(2000),
    })
    const manifest = lexicon.org.tangled.repo.manifest.$parse(response.body.value)

    return {
      description: manifest.description || undefined,
      name: manifest.declaration.name,
    }
  }
}
