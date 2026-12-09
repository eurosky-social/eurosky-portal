import cache from '@adonisjs/cache/services/main'
import app from '@adonisjs/core/services/app'
import { Client, type DidString } from '@atproto/lex'
import IdentityService from '#services/identity_service'
import env from '#start/env'

/**
 * Get the public URL of the PDS the portal is colocated with:
 * the URL people and other services see, such as in blob links.
 *
 * @returns
 *   URL.
 */
export function pdsPublicUrl(): string {
  return new URL(env.get('OAUTH_SERVICE')).href
}

/**
 * Get the URL to reach the colocated PDS directly from the portal
 * (`PDS_INTERNAL_URL`, default: `OAUTH_SERVICE`).
 *
 * @returns
 *   URL.
 */
export function pdsInternalUrl(): string {
  return new URL(env.get('PDS_INTERNAL_URL') ?? env.get('OAUTH_SERVICE')).href
}

/**
 * Build an unauthenticated client for the colocated PDS,
 * which hosts every account that can log in,
 * to read the repos of those accounts.
 *
 * @returns
 *   Client, which talks to the PDS directly,
 *   and the public URL of the PDS (for links).
 */
export function localPdsClient(): { client: Client; pds: string } {
  return { client: new Client({ service: pdsInternalUrl() }), pds: pdsPublicUrl() }
}

/**
 * Configuration.
 */
interface Options {
  /**
   * Whether to resolve the DID again instead of using the cache
   * (default: `false`).
   */
  fresh?: boolean | undefined
}

/**
 * Build an unauthenticated client for the PDS of any DID,
 * to read records of other people (such as posts that were liked).
 *
 * @param did
 *   DID.
 * @param options
 *   Configuration (optional).
 * @returns
 *   Promise that resolves to a client and the PDS it talks to.
 * @throws
 *   When the DID or its PDS cannot be resolved.
 */
export async function pdsClient(
  did: DidString,
  options?: Options | undefined
): Promise<{ client: Client; pds: string }> {
  const identity = await app.container.make(IdentityService)
  if (options?.fresh) await cache.delete({ key: `pds:${did}` })
  const pds = await cache.getOrSet({
    factory: () => identity.resolvePds(did),
    grace: '1d',
    key: `pds:${did}`,
    ttl: '10m',
  })
  return { client: new Client({ fetch: identity.fetch, service: pds }), pds }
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
