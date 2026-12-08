import logger from '@adonisjs/core/services/logger'
import cache from '@adonisjs/cache/services/main'
import { type AtUriString, isDidString, type l, xrpcSafe } from '@atproto/lex'
import { AtUri } from '@atproto/syntax'
import type { ElementContent } from 'hast'
import * as lexicon from '#lexicons/index'
import type { Jsonify } from '#shared/json'
import { toHast as bskyRichtextToHast } from '#utils/bsky_richtext'
import { type Embed, toEmbed } from '#utils/embed'
import { toWarning } from '#utils/label'
import { pdsClient } from '#utils/pds'
import { captureException } from '#utils/telemetry'

export type BskyAppProfile = Pick<
  lexicon.app.bsky.actor.defs.ProfileViewDetailed,
  'avatar' | 'displayName' | 'handle'
>

export type BskyAppPost = {
  /**
   * Author.
   */
  author: Pick<lexicon.app.bsky.actor.defs.ProfileViewBasic, 'avatar' | 'displayName' | 'handle'>

  /**
   * Images, link card, quote, etc.
   */
  embed: Embed | undefined

  /**
   * Main language, if given.
   */
  lang: string | undefined

  /**
   * `at://` URI of the post this replies to, if any.
   */
  replyUri: AtUriString | undefined

  /**
   * Text, with links, mentions, and tags.
   */
  text: Jsonify<Array<ElementContent>>

  /**
   * Whether to blur it, from labels.
   */
  warning: boolean
}

/**
 * Read public and unauthenticated data from the public Bluesky API.
 */
export class BskyAppService {
  private baseUrl = 'https://public.api.bsky.app'

  /**
   * Get a profile (`app.bsky.actor.getProfile`) with cache.
   *
   * @param did
   *   DID.
   * @returns
   *   Profile.
   */
  async getProfile(did: l.DidString) {
    return cache.getOrSet({
      factory: (ctx) => this.#getProfile(did).then((r) => r ?? ctx.skip()),
      grace: '10m',
      key: `bsky-app-profile:${did}`,
      ttl: '10m',
    })
  }

  /**
   * Get a post (`app.bsky.feed.getPosts`) with cache.
   *
   * @param uri
   *   `at://` URI.
   * @returns
   *   Post.
   */
  async getPost(uri: AtUriString) {
    return cache.getOrSet({
      factory: (ctx) => this.#getPost(uri).then((r) => r ?? ctx.skip()),
      grace: '10m',
      key: `bsky-app-post-v2:${uri}`,
      ttl: '10m',
    })
  }

  async #getProfile(did: l.DidString): Promise<BskyAppProfile | undefined> {
    const result = await xrpcSafe(this.baseUrl, lexicon.app.bsky.actor.getProfile.main, {
      params: { actor: did },
      signal: AbortSignal.timeout(1000),
    })

    if (!result.success) {
      logger.error(result, 'Invalid response from Bluesky App')
      captureException(result, {
        extra: { did },
        tags: { component: 'bsky_app_service' },
      })
      return
    }

    const { avatar, displayName, handle } = result.body
    return { avatar, displayName, handle }
  }

  async #getPost(uri: AtUriString): Promise<BskyAppPost | undefined> {
    const { host } = new AtUri(uri)
    const [result, pds] = await Promise.all([
      xrpcSafe(this.baseUrl, lexicon.app.bsky.feed.getPosts.main, {
        params: { uris: [uri] },
        signal: AbortSignal.timeout(1000),
      }),
      isDidString(host)
        ? pdsClient(host, { allowUnknownPds: true }).then(
            (d) => d.pds,
            (err: unknown) => {
              logger.warn({ did: host, err }, 'bsky app: cannot resolve pds of post author')
              return undefined
            }
          )
        : undefined,
    ])

    if (!result.success) {
      logger.error(result, 'Invalid response from Bluesky App')
      captureException(result, {
        extra: { uri },
        tags: { component: 'bsky_app_service' },
      })
      return
    }

    const post = result.body.posts[0]
    // The liked post could be removed, its author deactivated/suspended, etc.
    if (!post) return

    const {
      author: { avatar, did, displayName, handle },
    } = post
    const record = lexicon.app.bsky.feed.post.$ifMatches(post.record)

    return {
      author: { avatar, displayName, handle },
      embed: record?.embed && pds ? toEmbed(record.embed, { did, pds }) : undefined,
      lang: record?.langs?.at(0),
      replyUri: record?.reply?.parent.uri,
      text: record ? bskyRichtextToHast(record.text, record.facets) : [],
      warning: toWarning(record?.labels, post.labels),
    }
  }
}
