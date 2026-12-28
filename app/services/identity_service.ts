import { getPdsEndpoint } from '@atcute/identity'
import {
  CompositeDidDocumentResolver,
  CompositeHandleResolver,
  type DidDocumentResolver,
  type HandleResolver,
  LocalActorResolver,
  PlcDidDocumentResolver,
  type ResolvedActor,
  WebDidDocumentResolver,
  WellKnownHandleResolver,
  XrpcHandleResolver,
} from '@atcute/identity-resolver'
import { NodeDnsHandleResolver } from '@atcute/identity-resolver-node'
import { createSafeFetch } from '@atproto-labs/fetch-node'
import type { DidString } from '@atproto/lex'
import env from '#start/env'
import { getHandleDomains } from '#utils/oauth'

/**
 * Fetch for URLs that people control: HTTPS, default port, public addresses;
 * made once, as it has its own connection pool.
 */
const safeFetch = createSafeFetch({
  allowImplicitRedirect: true,
  responseMaxSize: 10 * 1024 * 1024,
})

/**
 * Handle resolver for handles elsewhere: DNS, and `.well-known` with
 * {@linkcode safeFetch}.
 */
const otherHandleResolver = new CompositeHandleResolver({
  methods: {
    dns: new NodeDnsHandleResolver(),
    http: new WellKnownHandleResolver({ fetch: safeFetch }),
  },
})

/**
 * Handle.
 */
type Handle = Parameters<HandleResolver['resolve']>[0]

/**
 * Options to resolve a handle.
 */
type ResolveHandleOptions = Parameters<HandleResolver['resolve']>[1]

/**
 * Fields of {@linkcode DomainHandleResolver}.
 */
interface DomainHandleResolverOptions {
  /**
   * Handle domains, each with a leading dot (see `getHandleDomains`).
   */
  domains: readonly string[]

  /**
   * Resolver for handles in `domains`.
   */
  local: HandleResolver

  /**
   * Resolver for other handles.
   */
  other: HandleResolver
}

/**
 * Handle resolver that resolves handles in our handle domains with our PDS.
 *
 * For this we can be faster than contacting each subdomain individually,
 * by contacting the PDS directly.
 */
export class DomainHandleResolver implements HandleResolver {
  #domains: readonly string[]
  #local: HandleResolver
  #other: HandleResolver

  constructor({ domains, local, other }: DomainHandleResolverOptions) {
    this.#domains = domains
    this.#local = local
    this.#other = other
  }

  /**
   * Resolve a handle.
   *
   * @param handle
   *   Handle.
   * @param options
   *   Options.
   * @returns
   *   DID.
   */
  resolve(handle: Handle, options?: ResolveHandleOptions): ReturnType<HandleResolver['resolve']> {
    const value = handle.toLowerCase()
    const local = this.#domains.some((domain) => value.endsWith(domain))
    return (local ? this.#local : this.#other).resolve(handle, options)
  }
}

/**
 * Resolve identities and read from the PDSes they point to,
 * guarding against server-side request forgery, as people control DID
 * documents and handles.
 *
 * Get it from the container, so tests can swap in one for their PDS.
 */
export default class IdentityService {
  /**
   * Fetch for DID documents and handles.
   */
  fetch: typeof globalThis.fetch = safeFetch

  /**
   * Whether a PDS is one we read from (see `pdsOrigins`).
   *
   * @param url
   *   URL of the PDS, or of something on it.
   * @returns
   *   Whether it is ours.
   */
  isOurPds(url: URL | string): boolean {
    return !this.pdsOrigins || this.pdsOrigins.has(new URL(url).origin)
  }

  /**
   * Handle resolver.
   */
  handleResolver: HandleResolver = new DomainHandleResolver({
    domains: getHandleDomains(),
    local: new XrpcHandleResolver({ serviceUrl: env.get('OAUTH_SERVICE') }),
    other: otherHandleResolver,
  })

  /**
   * PLC directory.
   */
  plcUrl = 'https://plc.directory'

  /**
   * Origins of PDSes to read from, `undefined` for any;
   * without external logins, only accounts on `OAUTH_SERVICE` can log in.
   */
  pdsOrigins: ReadonlySet<string> | undefined = env.get('ALLOW_EXTERNAL_LOGINS', false)
    ? undefined
    : new Set([new URL(env.get('OAUTH_SERVICE')).origin])

  /**
   * Fetch for PDSes: rejects origins not in `pdsOrigins`.
   */
  pdsFetch: typeof globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : input

    if (!this.isOurPds(url)) {
      throw new Error(`Cannot read from PDS \`${new URL(url).origin}\`: not ours`)
    }

    return this.fetch(input, init)
  }

  /**
   * Resolve a DID to its PDS and handle;
   * the handle is `handle.invalid` when it does not resolve back to the DID.
   *
   * @param did
   *   DID.
   * @returns
   *   DID, handle, and PDS.
   * @throws
   *   When the DID or its PDS cannot be resolved.
   */
  async resolveDid(did: DidString): Promise<ResolvedActor> {
    const resolver = new LocalActorResolver({
      didDocumentResolver: this.#didDocumentResolver(),
      handleResolver: this.handleResolver,
    })

    return resolver.resolve(did, {
      signal: AbortSignal.timeout(env.get('ATPROTO_RESOLVE_TIMEOUT', 5000)),
    })
  }

  /**
   * Resolve a DID to its PDS;
   * faster than {@linkcode IdentityService.resolveDid},
   * as it does not check the handle.
   *
   * @param did
   *   DID.
   * @returns
   *   PDS.
   * @throws
   *   When the DID or its PDS cannot be resolved.
   */
  async resolvePds(did: DidString): Promise<string> {
    const document = await this.#didDocumentResolver().resolve(did, {
      signal: AbortSignal.timeout(env.get('ATPROTO_RESOLVE_TIMEOUT', 5000)),
    })
    const pds = getPdsEndpoint(document)
    if (!pds) throw new Error(`Cannot find PDS of \`${did}\``)
    return new URL(pds).href
  }

  /**
   * Resolver for DID documents (`did:plc` and `did:web`).
   *
   * @returns
   *   Resolver.
   */
  #didDocumentResolver(): DidDocumentResolver {
    const { fetch } = this
    return new CompositeDidDocumentResolver({
      methods: {
        plc: new PlcDidDocumentResolver({ apiUrl: this.plcUrl, fetch }),
        web: new WebDidDocumentResolver({ fetch }),
      },
    })
  }
}
