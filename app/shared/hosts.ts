/**
 * Names of known PDS hosts to their display names.
 */
export const hosts: ReadonlyMap<string, string> = new Map([
  ['blacksky.app', 'Blacksky'],
  ['bsky.social', 'Bluesky'],
  ['cryptoanarchy.network', 'Blacksky'],
  ['eurosky.social', 'Eurosky'],
  ['myatproto.social', 'Blacksky'],
  ['pds.rip', 'pds.rip'],
  ['selfhosted.social', 'selfhosted.social'],
])

/**
 * Get the name of a known host by its OAuth issuer.
 *
 * @param url
 *   OAuth issuer.
 * @returns
 *   Display name.
 */
export function hostName(url: string): string | undefined {
  return hosts.get(new URL(url).hostname)
}
