import cache from '@adonisjs/cache/services/main'
import app from '@adonisjs/core/services/app'
import { Client, type DidString } from '@atproto/lex'
import IdentityService from '#services/identity_service'

/**
 * Configuration.
 */
interface Options {
  /**
   * Whether to read from any PDS (default: `false`).
   */
  allowUnknownPds?: boolean | undefined

  /**
   * Whether to resolve the DID again instead of using the cache
   * (default: `false`).
   */
  fresh?: boolean | undefined
}

/**
 * Error for a DID whose PDS is not ours (see `IdentityService#pdsOrigins`),
 * such as people who moved to another PDS.
 */
export class PdsNotOursError extends Error {
  /**
   * PDS.
   */
  pds: string

  /**
   * @param did
   *   DID.
   * @param pds
   *   PDS.
   */
  constructor(did: DidString, pds: string) {
    super(`Cannot read from PDS \`${pds}\` of \`${did}\`: not ours`)
    this.name = 'PdsNotOursError'
    this.pds = pds
  }
}

/**
 * Build an unauthenticated client for the PDS of a DID.
 *
 * @param did
 *   DID.
 * @param options
 *   Configuration (optional).
 * @returns
 *   Promise that resolves to a client and the PDS it talks to.
 * @throws
 *   When the DID or its PDS cannot be resolved,
 *   or {@linkcode PdsNotOursError} when the PDS is not ours.
 */
export async function pdsClient(
  did: DidString,
  options?: Options | undefined
): Promise<{ client: Client; pds: string }> {
  const identity = await app.container.make(IdentityService)
  if (options?.fresh) await cache.delete({ key: `pds-resolve:${did}` })
  const { pds } = await cache.getOrSet({
    factory: () => identity.resolveDid(did),
    grace: '10m',
    key: `pds-resolve:${did}`,
    ttl: '10m',
  })
  if (options?.allowUnknownPds) {
    return { client: new Client({ fetch: identity.fetch, service: pds }), pds }
  }

  if (!identity.isOurPds(pds)) throw new PdsNotOursError(did, pds)
  return { client: new Client({ fetch: identity.pdsFetch, service: pds }), pds }
}

/**
 * Get a client for the repo of a person with their PDS session.
 *
 * @param did
 *   DID of the person.
 * @returns
 *   Client.
 * @throws
 *   When there is no session or it cannot be restored.
 */
export async function pdsSessionClient(did: DidString): Promise<Client> {
  const { client } = await app.container.make('atproto.oauth.client')
  return new Client(await client.restore(did))
}
