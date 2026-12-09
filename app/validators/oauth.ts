import vine from '@vinejs/vine'
import { getHandleDomains } from '#utils/oauth'

const handleDomains = getHandleDomains()
const handleDomain = handleDomains.at(0)

/**
 * Normalize what people type to sign in into a handle or email address.
 *
 * We allow username, @username, @username.eurosky.social,
 * username@eurosky.social, or @username@eurosky.social:
 * not standard handle formats, but what we have seen entered during user
 * testing;
 * and email addresses.
 *
 * @param value
 *   Input.
 * @returns
 *   Handle or email address.
 */
export function normalizeIdentifier(value: string): string {
  let result = value.trim()

  // Remove leading @ signs.
  if (result.startsWith('@')) result = result.slice(1)

  // Remove @ signs separating username from handle domain component:
  // e.g., username@eurosky.social, but only if it's a handle domain
  // so username@gmail.com stays an email address
  // (domains start with a dot, so `.eurosky.social` > `@eurosky.social`).
  const atDomain = handleDomains.find((domain) =>
    result.toLowerCase().endsWith('@' + domain.slice(1))
  )
  if (atDomain) result = result.slice(0, -atDomain.length) + atDomain

  // Append handle domain if only a username was entered.
  if (!result.includes('.') && !result.includes('@') && handleDomain) result += handleDomain

  // Handles and email addresses are case-insensitive.
  result = result.toLowerCase()

  // Common typo.
  // `alice.bluesky.social` > `alice.bsky.social`.
  if (result.endsWith('.bluesky.social')) {
    result = result.slice(0, -'.bluesky.social'.length) + '.bsky.social'
  }

  return result
}

export const loginRequestValidator = vine.create({
  // Email code, when the PDS asked for one.
  code: vine.string().trim().maxLength(64).optional(),
  // Handle, username, or email address.
  identifier: vine.string().trim().minLength(1).maxLength(512).transform(normalizeIdentifier),
  password: vine.string().minLength(1).maxLength(1024),
})

export const signupRequestValidator = vine.create({
  terms: vine.accepted(),
})
