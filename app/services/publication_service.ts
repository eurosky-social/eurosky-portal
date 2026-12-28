import cache from '@adonisjs/cache/services/main'
import logger from '@adonisjs/core/services/logger'
import type { AtUriString } from '@atproto/lex'
import { ifAtUriString, isDidIdentifier, parseAtUriString } from '@atproto/syntax'
import * as lexicon from '#lexicons/index'
import { AtStoreService } from '#services/atstore_service'
import {
  type SiteStandardDocumentDetail,
  default as ActivityTransformer,
} from '#transformers/activity_transformer'
import { type BlobLocator, toBlobLocator } from '#utils/blob'
import { pdsClient } from '#utils/pds'

/**
 * Where a document (`site.standard.document`) lives:
 * its publication, or its site when it has no publication.
 */
export type DocumentSite = {
  /**
   * App in our catalog that hosts the site, if known.
   */
  app?: { iconUrl: string | null; name: string } | undefined

  /**
   * URL of the document on the site.
   */
  documentUrl?: string | undefined

  /**
   * Publication, if the document is in one.
   */
  publication?: Publication | undefined

  /**
   * URL of the site: of the publication, or the `site` of the document
   * (example: `https://a.pckt.blog/`).
   */
  url: string
}

/**
 * Publication (`site.standard.publication`).
 */
export type Publication = {
  /**
   * Icon.
   */
  icon?: BlobLocator | undefined

  /**
   * Name.
   */
  name: string

  /**
   * URL (example: `https://a.pckt.blog`).
   */
  url: string
}

/**
 * Read publications (`site.standard.publication`) and their documents
 * (`site.standard.document`) from the PDS of their authors.
 */
export class PublicationService {
  /**
   * Get a document with cache.
   *
   * @param uri
   *   `at://` URI.
   * @returns
   *   Document.
   */
  async getDocument(uri: AtUriString): Promise<SiteStandardDocumentDetail | undefined> {
    return cache.getOrSet({
      factory: (ctx) => this.#getDocument(uri).then((r) => r ?? ctx.skip()),
      grace: '1h',
      key: `document:${uri}`,
      ttl: '1h',
    })
  }

  async #getDocument(uri: AtUriString): Promise<SiteStandardDocumentDetail | undefined> {
    const parsed = parseAtUriString(uri)
    if (!parsed.success) return
    const { authority, collection, rkey } = parsed.value
    if (!isDidIdentifier(authority) || collection !== 'site.standard.document' || !rkey) return

    try {
      const { client, pds } = await pdsClient(authority, { allowUnknownPds: true })
      const response = await client.getRecord(collection, rkey, {
        repo: authority,
        signal: AbortSignal.timeout(2000),
      })
      const document = lexicon.site.standard.document.$ifMatches(response.body.value)
      if (!document) return
      const result = new ActivityTransformer(document, { did: authority, pds, uri }).toObject()
      return result.$type === 'site.standard.document' ? result : undefined
    } catch (err) {
      // Could be removed, author deactivated, etc.
      logger.warn({ err, uri }, 'publication: cannot fetch document')
    }
  }

  /**
   * Get where a document lives.
   *
   * @param site
   *   `site` of the document:
   *   a web URL, or the `at://` URI of a publication.
   * @param path
   *   `path` of the document.
   * @returns
   *   Site.
   */
  async getDocumentSite(site: string, path: string | undefined): Promise<DocumentSite | undefined> {
    const uri = ifAtUriString(site)
    const publication = uri ? await this.getPublication(uri) : undefined
    const base = URL.parse(publication ? publication.url : site)
    if (!base || (base.protocol !== 'http:' && base.protocol !== 'https:')) return

    // `a.pckt.blog` is on `pckt.blog`.
    const apps = await new AtStoreService().getApps()
    const app = apps.find((app) => {
      const appHost = URL.parse(app.externalUrl ?? '')?.hostname.replace(/^www\./, '')
      return appHost && (base.hostname === appHost || base.hostname.endsWith('.' + appHost))
    })

    // Joined instead of resolved on purpose.
    const documentUrl = path
      ? URL.parse(
          base.origin + base.pathname.replace(/\/+$/, '') + (path.startsWith('/') ? '' : '/') + path
        )?.href
      : undefined

    return {
      app: app ? { iconUrl: app.listing.iconUrl, name: app.listing.name } : undefined,
      documentUrl,
      publication,
      url: base.href,
    }
  }

  /**
   * Get a publication with cache.
   *
   * @param uri
   *   `at://` URI.
   * @returns
   *   Publication.
   */
  async getPublication(uri: AtUriString): Promise<Publication | undefined> {
    return cache.getOrSet({
      factory: (ctx) => this.#getPublication(uri).then((r) => r ?? ctx.skip()),
      grace: '1h',
      key: `publication:${uri}`,
      ttl: '1h',
    })
  }

  async #getPublication(uri: AtUriString): Promise<Publication | undefined> {
    const parsed = parseAtUriString(uri)
    if (!parsed.success) return
    const { authority, collection, rkey } = parsed.value
    if (!isDidIdentifier(authority) || collection !== 'site.standard.publication' || !rkey) {
      return
    }

    try {
      const { client, pds } = await pdsClient(authority, { allowUnknownPds: true })
      const response = await client.getRecord(collection, rkey, {
        repo: authority,
        signal: AbortSignal.timeout(2000),
      })
      const publication = lexicon.site.standard.publication.$ifMatches(response.body.value)
      if (!publication) return
      const { icon, name, url } = publication
      return {
        icon: icon ? toBlobLocator(icon, { did: authority, pds }) : undefined,
        name,
        url,
      }
    } catch (err) {
      // Could be removed, author deactivated, etc.
      logger.warn({ err, uri }, 'publication: cannot fetch publication')
    }
  }
}
