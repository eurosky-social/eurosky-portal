/**
 * How the text of a link shows its URL.
 *
 * * `'full'` — the whole URL
 * * `'short'` — the URL without protocol, perhaps cut off with an ellipsis
 */
export type UrlLabel = 'full' | 'short'

/**
 * Number of characters of the path, search, and hash that Bluesky keeps
 * whole; longer ones are cut to `shortPathSize`.
 *
 * See `toShortUrl` in `bluesky-social/social-app`
 * (`src/lib/strings/url-helpers.ts`).
 */
const maxPathSize = 15

/**
 * Number of characters of the path, search, and hash that Bluesky keeps when
 * it cuts them off.
 */
const shortPathSize = 13

const ellipsis = /(?:\.\.\.|…)$/
const protocol = /^https?:\/\//i

/**
 * Shorten a URL for display, the way the Bluesky composer does when it writes
 * links into post text.
 *
 * Drops the protocol, keeps the host, and cuts off the path, search, and hash
 * if they are long.
 *
 * @param url
 *   URL.
 * @returns
 *   Short URL; the given value if it is not an `http:` or `https:` URL.
 */
export function toShortUrl(url: string): string {
  let parsed: URL

  try {
    parsed = new URL(url)
  } catch {
    return url
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return url

  const path = (parsed.pathname === '/' ? '' : parsed.pathname) + parsed.search + parsed.hash

  return parsed.host + (path.length > maxPathSize ? path.slice(0, shortPathSize) + '...' : path)
}

/**
 * Check how the text of a link shows its URL.
 *
 * Clients shorten URLs in different ways,
 * so a short label is any text, without protocol, that the URL starts with,
 * as long as it includes the host and ends in an ellipsis if it is cut off.
 *
 * @param text
 *   Text of the link.
 * @param url
 *   URL of the link.
 * @returns
 *   How `text` shows `url`; `undefined` if it does not, such as for custom
 *   link text.
 */
export function toUrlLabel(text: string, url: string): UrlLabel | undefined {
  if (text === url) return 'full'

  let host: string

  try {
    host = new URL(url).host
  } catch {
    return
  }

  const bare = url.replace(protocol, '')
  const prefix = text.replace(ellipsis, '')

  if (!prefix.startsWith(host)) return

  if (prefix === text) {
    if (text === bare || text + '/' === bare) return 'short'
  } else if (bare.startsWith(prefix)) {
    return 'short'
  }
}
