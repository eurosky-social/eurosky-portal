import { type PublicAtUriParts, type AtUriString, ifAtIdentifierString } from '@atproto/syntax'
import type { MessageKey } from '#shared/i18n'

/**
 * Hashtag.
 */
export interface AtTagUriParts {
  tag: string
}

/**
 * App in our catalog;
 * more info (name, icon, description) is fetched from `atstore.fyi`.
 *
 * To add one,
 * search the atstore for an app
 * (for example,
 * `https://atstore.fyi/xrpc/fyi.atstore.directory.searchListings?q=sifa`),
 * and use the `at://…` URI you see there as `atUri`.
 */
export interface CatalogApp {
  /**
   * URI of the atstore listing.
   */
  atUri: AtUriString

  /**
   * Category message key (example: `apps.category.events`);
   * apps w/o category are hidden from lists,
   * but still have a detail page and can be used by the “open with” launcher.
   */
  category?: MessageKey | undefined

  /**
   * Whether to show the app “outside” of the apps page.
   */
  featured?: boolean | undefined

  /**
   * How the “open with” launcher opens things in this app.
   */
  launcher?: Launcher | undefined

  /**
   * Stamp of approval.
   */
  madeInEurope?: boolean | undefined

  /**
   * Custom category: apps recommended by eurosky.
   */
  recommended?: boolean | undefined
}

/**
 * Turn `at://` URI parts into a web URL for an app, if it supports them.
 */
export type FromAtUri = (parts: PublicAtUriParts | AtTagUriParts) => string | undefined

/**
 * How the “open with” launcher opens things in an app.
 */
interface Launcher {
  /**
   * Turn `at://` URI parts into a web URL of this app.
   */
  fromAtUri: FromAtUri

  /**
   * Turn a web URL of this app into `at://` URI parts.
   */
  toAtUri: ToAtUri
}

/**
 * Turn a web URL of an app into `at://` URI parts, if it is one.
 */
export type ToAtUri = (url: URL) => PublicAtUriParts | AtTagUriParts | undefined

/**
 * Mu.
 */
export const muRkey = '3mqmb7emiusy5'

/**
 * Catalog.
 */
export const apps: ReadonlyArray<CatalogApp> = [
  // atmo.rsvp
  {
    atUri: 'at://did:plc:b63bmauox6z5rbibwrhxrdnw/fyi.atstore.listing.detail/3moebodfjt2oq',
    category: 'apps.category.events',
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return
        if (parts.collection === 'community.lexicon.calendar.event' && parts.rkey)
          return `https://atmo.rsvp/p/${parts.authority}/e/${parts.rkey}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'atmo.rsvp') return
        const event = /^\/p\/([^/]+)\/e\/([^/]+)\/?$/.exec(url.pathname)
        const authority = event ? ifAtIdentifierString(event[1]) : undefined
        if (event && authority) {
          return {
            isSpace: false,
            authority,
            collection: 'community.lexicon.calendar.event',
            rkey: event[2],
          }
        }
      },
    },
    madeInEurope: true,
    recommended: true,
  },
  // Atstore
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mkjss6n7vuza',
    category: 'apps.category.reviews',
  },
  // Blento
  {
    atUri: 'at://did:plc:4fdwezqvlw4mu2qwn7wqsmej/fyi.atstore.listing.detail/3mkk4kacxbk3a',
    category: 'apps.category.personalPage',
    featured: true,
    madeInEurope: true,
  },
  // Bluesky
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mj667g65ct2x',
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return `https://bsky.app/hashtag/${encodeURIComponent(parts.tag)}`
        const base = `https://bsky.app/profile/${parts.authority}`
        if (!parts.collection || parts.collection === 'app.bsky.actor.profile') return base
        if (parts.collection === 'app.bsky.feed.post' && parts.rkey) {
          return `${base}/post/${parts.rkey}`
        }
      },
      toAtUri: (url) => {
        if (url.hostname !== 'bsky.app') return

        const [, rawTag] = /^\/hashtag\/([^/]+)\/?$/.exec(url.pathname) ?? []
        if (rawTag) {
          try {
            return { tag: decodeURIComponent(rawTag) }
          } catch {
            return
          }
        }

        const profileMatch = /^\/profile\/([^/]+)(?:\/post\/([^/]+))?\/?$/.exec(url.pathname)
        if (!profileMatch) return
        const [, rawAuthority, rkey] = profileMatch
        const authority = rawAuthority ? ifAtIdentifierString(rawAuthority) : undefined
        if (!authority) return
        if (rkey) return { isSpace: false, authority, collection: 'app.bsky.feed.post', rkey }
        return { isSpace: false, authority }
      },
    },
  },
  // Bookhive
  {
    atUri: 'at://did:plc:enu2j5xjlqsjaylv3du4myh4/fyi.atstore.listing.detail/3mkigtshwosb3',
    category: 'apps.category.reviews',
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return
        if (parts.collection === 'buzz.bookhive.catalogBook' && parts.rkey)
          return `https://bookhive.buzz/books/${parts.rkey}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'bookhive.buzz') return
        const book = /^\/books\/([^/]+)\/?$/.exec(url.pathname)
        if (book?.[1]) {
          return {
            isSpace: false,
            authority: 'did:plc:enu2j5xjlqsjaylv3du4myh4',
            collection: 'buzz.bookhive.catalogBook',
            rkey: book[1],
          }
        }
      },
    },
  },
  // Cartes.app
  {
    atUri: 'at://did:plc:eypg6v3q62jkpoxbgicirvjs/fyi.atstore.listing.detail/3mnhhgryggkoj',
    category: 'apps.category.reviews',
    madeInEurope: true,
  },
  // Chive
  {
    atUri: 'at://did:plc:7natp5xae72bddaqlkef2t4e/fyi.atstore.listing.detail/3mkkxgeomikmf',
    category: 'apps.category.readWrite',
  },
  // Colibri
  {
    atUri: 'at://did:plc:mprdjqjluoswa7awzggaggj3/fyi.atstore.listing.detail/3mkiem5w5k2l6',
    category: 'apps.category.social',
    madeInEurope: true,
  },
  // Currents
  {
    atUri: 'at://did:plc:jaur46k6ijyfvl4lojza7eic/fyi.atstore.listing.detail/3mkl2pbqle2p6',
    category: 'apps.category.photoVideo',
    madeInEurope: true,
  },
  // Flashes
  {
    atUri: 'at://did:plc:24kqkpfy6z7avtgu3qg57vvl/fyi.atstore.listing.detail/3mkizzu7lp2a3',
    category: 'apps.category.photoVideo',
    madeInEurope: true,
    recommended: true,
  },
  // Germ
  {
    atUri: 'at://did:plc:4yvwfwxfz5sney4twepuzdu7/fyi.atstore.listing.detail/3ml2bxdff2kv7',
    category: 'apps.category.social',
  },
  // Glean
  {
    atUri: 'at://did:plc:7fx3svzgnlvzighbczz3mmsd/fyi.atstore.listing.detail/3mklb6venl2dg',
    category: 'apps.category.readWrite',
  },
  // Grain
  {
    atUri: 'at://did:plc:e7rftrdyz5e2rw4y6ocszew2/fyi.atstore.listing.detail/3mkinhlyjfk55',
    category: 'apps.category.photoVideo',
    recommended: true,
  },
  // Kimbia
  {
    atUri: 'at://did:plc:gktrthagvfvzkotyr3n2foox/fyi.atstore.listing.detail/3mtpahouumsbs',
    category: 'apps.category.sport',
    madeInEurope: true,
  },
  // kipclip
  {
    atUri: 'at://did:plc:3zzkrrjtsmo7nnwnvhex3auj/fyi.atstore.listing.detail/3mkip5bumt2p5',
    category: 'apps.category.bookmark',
  },
  // Leaflet
  {
    atUri: 'at://did:plc:btxrwcaeyodrap5mnjw2fvmz/fyi.atstore.listing.detail/3mkijfr6sts5l',
    category: 'apps.category.readWrite',
  },
  // Margin
  {
    atUri: 'at://did:plc:rjqn3agdb74cszhqcpii4sne/fyi.atstore.listing.detail/3mkid4nadskrz',
    category: 'apps.category.bookmark',
  },
  // Marque
  {
    atUri: 'at://did:plc:nckosudltxrtrjkt4zz4jy5y/fyi.atstore.listing.detail/3mlweswilzk3p',
    category: 'apps.category.development',
  },
  // Mu
  {
    atUri: `at://did:plc:izttpdp3l6vss5crelt5kcux/fyi.atstore.listing.detail/${muRkey}`,
    category: 'apps.category.social',
    featured: true,
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return `https://mu.social/hashtag/${encodeURIComponent(parts.tag)}`
        const base = `https://mu.social/profile/${parts.authority}`
        if (!parts.collection || parts.collection === 'app.bsky.actor.profile') return base
        if (parts.collection === 'app.bsky.feed.post' && parts.rkey)
          return `${base}/post/${parts.rkey}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'mu.social') return

        const [, rawTag] = /^\/hashtag\/([^/]+)\/?$/.exec(url.pathname) ?? []
        if (rawTag) {
          try {
            return { tag: decodeURIComponent(rawTag) }
          } catch {
            return
          }
        }

        const profileMatch = /^\/profile\/([^/]+)(?:\/post\/([^/]+))?\/?$/.exec(url.pathname)
        if (!profileMatch) return
        const [, rawAuthority, rkey] = profileMatch
        const authority = rawAuthority ? ifAtIdentifierString(rawAuthority) : undefined
        if (!authority) return
        if (rkey) return { isSpace: false, authority, collection: 'app.bsky.feed.post', rkey }
        return { isSpace: false, authority }
      },
    },
    madeInEurope: true,
    recommended: true,
  },
  // npmx
  {
    atUri: 'at://did:plc:u5zp7npt5kpueado77kuihyz/fyi.atstore.listing.detail/3mknyydlui2jc',
    category: 'apps.category.development',
    madeInEurope: true,
  },
  // Offprint
  {
    atUri: 'at://did:plc:pgjkomf37an4czloay5zeth6/fyi.atstore.listing.detail/3mkni5k5q5kxx',
    category: 'apps.category.readWrite',
  },
  // pckt
  {
    atUri: 'at://did:plc:revjuqmkvrw6fnkxppqtszpv/fyi.atstore.listing.detail/3mkkyjyup6kdv',
    category: 'apps.category.readWrite',
    featured: true,
    recommended: true,
  },
  // Popfeed
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mj66fhgmnh2x',
    category: 'apps.category.reviews',
    recommended: true,
  },
  // Semble
  {
    atUri: 'at://did:plc:k7wclckeajmuibxbamtbejjg/fyi.atstore.listing.detail/3mkiitkc44spk',
    category: 'apps.category.bookmark',
  },
  // Sifa ID
  {
    atUri: 'at://did:plc:2f2ahswozqy4v5lvu676375y/fyi.atstore.listing.detail/3mkduyazhqc6y',
    category: 'apps.category.personalPage',
    madeInEurope: true,
    recommended: true,
  },
  // Sill
  {
    atUri: 'at://did:plc:ryed5tnzwmpwbidrsuwrlwwb/fyi.atstore.listing.detail/3mkkdlphhxkgj',
    category: 'apps.category.readWrite',
    recommended: true,
  },
  // Skeets
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mj66gqhdkq2f',
    category: 'apps.category.social',
    madeInEurope: true,
  },
  // Skylights
  {
    atUri: 'at://did:plc:4adlzwqtkv4dirxjwq4c3tlm/fyi.atstore.listing.detail/3mknw3yzlz2bp',
    category: 'apps.category.photoVideo',
  },
  // Skywalker
  {
    atUri: 'at://did:plc:zzmeflm2wzrrgcaam6bw3kaf/fyi.atstore.listing.detail/3mkpls2aa62c3',
    category: 'apps.category.social',
    madeInEurope: true,
  },
  // Smoke signal
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mj66hobtig2d',
    category: 'apps.category.events',
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return
        if (parts.collection === 'community.lexicon.calendar.event' && parts.rkey)
          return `https://smokesignal.events/${parts.authority}/${parts.rkey}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'smokesignal.events') return
        const event = /^\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname)
        const authority = event ? ifAtIdentifierString(event[1]) : undefined
        if (event && authority) {
          return {
            isSpace: false,
            authority,
            collection: 'community.lexicon.calendar.event',
            rkey: event[2],
          }
        }
      },
    },
  },
  // Spark
  {
    atUri: 'at://did:plc:cveom2iroj3mt747sd4qqnr2/fyi.atstore.listing.detail/3mkqg5sf3gsde',
    category: 'apps.category.photoVideo',
  },
  // Standard reader
  {
    atUri: 'at://did:plc:f4os2wz5fjl56xpwcvtnqu7m/fyi.atstore.listing.detail/3mpjb3fty62nt',
    category: 'apps.category.readWrite',
    launcher: {
      fromAtUri: (parts) => {
        if ('tag' in parts) return
        // Standard Reader has user links, but we don’t return them.
        // `https://standard-reader.app/u/${parts.authority}`
        if (!parts.collection) return
        if (parts.collection === 'site.standard.document' && parts.rkey)
          return `https://standard-reader.app/a/${parts.authority}/${parts.rkey}`
        if (parts.collection === 'site.standard.publication' && parts.rkey)
          return `https://standard-reader.app/p/${parts.authority}/${parts.rkey}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'standard-reader.app') return

        const profile = /^\/u\/([^/]+)\/?$/.exec(url.pathname)
        const profileAuthority = profile?.[1] ? ifAtIdentifierString(profile[1]) : undefined
        if (profileAuthority) return { isSpace: false, authority: profileAuthority }

        const article = /^\/a\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname)
        const articleAuthority = article ? ifAtIdentifierString(article[1]) : undefined
        if (article && articleAuthority) {
          return {
            isSpace: false,
            authority: articleAuthority,
            collection: 'site.standard.document',
            rkey: article[2],
          }
        }

        const publication = /^\/p\/([^/]+)\/([^/]+)\/?$/.exec(url.pathname)
        const publicationAuthority = publication ? ifAtIdentifierString(publication[1]) : undefined
        if (publication && publicationAuthority) {
          return {
            isSpace: false,
            authority: publicationAuthority,
            collection: 'site.standard.publication',
            rkey: publication[2],
          }
        }
      },
    },
    recommended: true,
  },
  // Stream.place
  {
    atUri: 'at://did:plc:rbvrr34edl5ddpuwcubjiost/fyi.atstore.listing.detail/3mkijapfmwcvs',
    category: 'apps.category.photoVideo',
  },
  // Tablecrew
  {
    atUri: 'at://did:plc:erq7dkfm5xaq4o66rmtaas53/fyi.atstore.listing.detail/3n466ut4gssdq',
    category: 'apps.category.social',
    madeInEurope: true,
  },
  // Tangled
  {
    atUri: 'at://did:plc:dvy6bdnofdfc4php4s5b457d/fyi.atstore.listing.detail/3mj66idq2fp2t',
    category: 'apps.category.development',
    launcher: {
      // Repositories have their own DIDs, which Tangled redirects to.
      fromAtUri: (parts) => {
        if ('tag' in parts) return
        if (
          parts.collection === 'org.tangled.actor.profile' ||
          parts.collection === 'org.tangled.repo.manifest'
        )
          return `https://tangled.org/${parts.authority}`
      },
      toAtUri: (url) => {
        if (url.hostname !== 'tangled.org') return
        const repo = /^\/(did:[^/]+)\/?$/.exec(url.pathname)
        const authority = repo ? ifAtIdentifierString(repo[1]) : undefined
        if (authority)
          return {
            isSpace: false,
            authority,
            collection: 'org.tangled.repo.manifest',
            rkey: 'self',
          }
      },
    },
    madeInEurope: true,
  },
  // Wisp
  {
    atUri: 'at://did:plc:7puq73yz2hkvbcpdhnsze2qw/fyi.atstore.listing.detail/3mkqaxwdkz2mp',
    category: 'apps.category.development',
  },
]
