/**
 * Names of known PDS hosts to their display names.
 */
export const hosts: ReadonlyMap<string, string> = new Map([
  ['acorn.place', 'Blacksky'],
  ['afrolatinsky.app', 'Blacksky'],
  ['aster.id', 'Aster'],
  ['blacksky.app', 'Blacksky'],
  ['bsky.social', 'Bluesky'],
  ['colibri.social', 'Colibri'],
  ['cryptoanarchy.network', 'Blacksky'],
  ['dplc.rip', 'pds.rip'],
  ['eurosky.social', 'Eurosky'],
  ['kimbia.social', 'Kimbia'],
  ['latinsky.app', 'Blacksky'],
  ['margin.cafe', 'Margin'],
  ['mu.social', 'Eurosky'],
  ['myatproto.social', 'Blacksky'],
  ['northsky.social', 'Northsky'],
  ['npmx.social', 'npmx'],
  ['oso.social', 'oso.social'],
  ['pckt.cafe', 'pckt'],
  ['pds.oso.social', 'oso.social'],
  ['pds.pckt.cafe', 'pckt'],
  ['pds.rip', 'pds.rip'],
  ['pds.semble.so', 'Semble'],
  ['pds.sill.social', 'Sill'],
  ['pds.sprk.so', 'Spark'],
  ['selfhosted.social', 'selfhosted.social'],
  ['sill.social', 'Sill'],
  ['silly.best', 'Margin'],
  ['smbl.so', 'Semble'],
  ['sprk.so', 'Spark'],
  ['stream.place', 'Stream.place'],
  ['streamplace.com', 'Stream.place'],
  ['tngl.sh', 'Tangled'],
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
