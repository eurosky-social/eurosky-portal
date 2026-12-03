import type { HttpContext } from '@adonisjs/core/http'
import { type DidString, isDidString } from '@atproto/lex'

/**
 * Name of the cookie with the DIDs of the accounts that logged in last,
 * newest first;
 * DIDs, because handles can change, and logging in with a DID does not need
 * to resolve a handle.
 */
const cookieName = 'last_accounts'

/**
 * How many accounts to remember.
 */
const limit = 3

/**
 * Get the accounts that logged in last.
 *
 * @param request
 *   Request.
 * @returns
 *   DIDs, newest first.
 */
export function getLastAccounts(request: HttpContext['request']): Array<DidString> {
  const value: unknown = request.cookie(cookieName)
  if (!Array.isArray(value)) return []
  const dids: Array<DidString> = []
  for (const did of value) if (typeof did === 'string' && isDidString(did)) dids.push(did)
  return dids.slice(0, limit)
}

/**
 * Remember an account that logged in, also after logging out.
 *
 * @param context
 *   Request and response.
 * @param did
 *   DID.
 * @returns
 *   Nothing.
 */
export function rememberAccount(
  { request, response }: Pick<HttpContext, 'request' | 'response'>,
  did: DidString
): undefined {
  const dids = [did, ...getLastAccounts(request).filter((d) => d !== did)].slice(0, limit)
  response.cookie(cookieName, dids, { maxAge: '400d' })
}

/**
 * Forget an account that logged in.
 *
 * @param context
 *   Request and response.
 * @param did
 *   DID.
 * @returns
 *   Nothing.
 */
export function forgetAccount(
  { request, response }: Pick<HttpContext, 'request' | 'response'>,
  did: string
): undefined {
  const dids = getLastAccounts(request).filter((d) => d !== did)
  response.cookie(cookieName, dids, { maxAge: '400d' })
}
