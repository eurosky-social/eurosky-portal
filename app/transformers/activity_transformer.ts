import { BaseTransformer } from '@adonisjs/core/transformers'
import { type AtUriString, type DidString, isDidString } from '@atproto/lex'
import { AtUri, ifAtUriString } from '@atproto/syntax'
import type { ElementContent, Root } from 'hast'
import { truncate } from 'hast-util-truncate'
import * as lexicon from '#lexicons/index'
import { toBookStatus } from '#shared/book'
import type { Jsonify } from '#shared/json'
import { toRsvpStatus } from '#shared/rsvp'
import { type Activity, toCreatedAt } from '#utils/activity'
import { type Context, toBlobLocator } from '#utils/blob'
import { toCalendarEvent } from '#utils/calendar_event'
import { toEmbed } from '#utils/embed'
import { htmlToHast } from '#utils/html'
import { toWarning } from '#utils/label'
import { toHast as bskyRichtextToHast } from '#utils/bsky_richtext'
import { toHast as leafletToHast } from '#utils/leaflet'
import { toHast as offprintToHast } from '#utils/offprint'
import { toHast as pcktToHast } from '#utils/pckt'

export type ActivityDetail = ReturnType<ActivityTransformer['toObject']>
export type AppBskyFeedLikeDetail = ReturnType<AppBskyFeedLike['toObject']>
export type AppBskyFeedPostDetail = ReturnType<AppBskyFeedPost['toObject']>
export type AppBskyGraphFollowDetail = ReturnType<AppBskyGraphFollow['toObject']>
export type BuzzBookhiveBookDetail = ReturnType<BuzzBookhiveBook['toObject']>
export type SiteStandardDocumentDetail = ReturnType<SiteStandardDocument['toObject']>

export interface RecordContext extends Context {
  /**
   * `at://` URI of the record itself.
   */
  uri: AtUriString
}

export default class ActivityTransformer extends BaseTransformer<Activity> {
  #context: RecordContext

  constructor(resource: Activity, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const { resource } = this
    const { $type } = resource

    switch ($type) {
      case 'app.bsky.feed.like':
      case 'app.bsky.feed.repost':
        return new AppBskyFeedLike(resource).toObject()
      case 'app.bsky.feed.post':
        return new AppBskyFeedPost(resource, this.#context).toObject()
      case 'app.bsky.graph.follow':
        return new AppBskyGraphFollow(resource).toObject()
      case 'buzz.bookhive.book':
        return new BuzzBookhiveBook(resource, this.#context).toObject()
      case 'community.lexicon.calendar.event':
        return new CommunityLexiconCalendarEvent(resource, this.#context).toObject()
      case 'community.lexicon.calendar.rsvp':
        return new CommunityLexiconCalendarRsvp(resource).toObject()
      case 'fyi.atstore.listing.favorite':
        return new FyiAtstoreListingFavorite(resource).toObject()
      case 'org.tangled.feed.star':
        return new OrgTangledFeedStar(resource).toObject()
      case 'org.tangled.graph.follow':
        return new OrgTangledGraphFollow(resource, this.#context).toObject()
      case 'org.tangled.repo.declaration':
        return new OrgTangledRepoDeclaration(resource, this.#context).toObject()
      case 'site.standard.document':
        return new SiteStandardDocument(resource, this.#context).toObject()
      case 'site.standard.graph.recommend':
        return new SiteStandardGraphRecommend(resource).toObject()
      case 'site.standard.graph.subscription':
        return new SiteStandardGraphSubscription(resource, this.#context).toObject()
      default:
        throw new Error(`Unsupported activity type: ${$type}`)
    }
  }
}

class AppBskyFeedLike extends BaseTransformer<
  lexicon.app.bsky.feed.like.Main | lexicon.app.bsky.feed.repost.Main
> {
  toObject() {
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: this.resource.subject.uri,
    }
  }
}

class AppBskyFeedPost extends BaseTransformer<lexicon.app.bsky.feed.post.Main> {
  #context: RecordContext

  constructor(resource: lexicon.app.bsky.feed.post.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const embed = this.resource.embed ? toEmbed(this.resource.embed, this.#context) : undefined
    const openUri = this.#context.uri
    const replyUri = this.resource.reply ? this.resource.reply.parent.uri : undefined
    const text: Jsonify<Array<ElementContent>> = bskyRichtextToHast(
      this.resource.text,
      this.resource.facets
    )
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      embed,
      lang: this.resource.langs?.at(0),
      openUri,
      replyUri,
      text,
      warning: toWarning(this.resource.labels),
    }
  }
}

class AppBskyGraphFollow extends BaseTransformer<lexicon.app.bsky.graph.follow.Main> {
  toObject() {
    const { subject } = this.resource
    const openUri: AtUriString = `at://${subject}`
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri,
      subject,
    }
  }
}

class BuzzBookhiveBook extends BaseTransformer<lexicon.buzz.bookhive.book.Main> {
  #context: RecordContext

  constructor(resource: lexicon.buzz.bookhive.book.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const { authors, cover, hiveBookUri, review } = this.resource

    return {
      ...this.pick(this.resource, ['$type', 'finishedAt', 'stars', 'startedAt', 'title']),
      authors: authors.split('\t').filter(Boolean),
      cover: cover ? toBlobLocator(cover, this.#context) : undefined,
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: ifAtUriString(hiveBookUri) ?? this.#context.uri,
      review: review ? htmlToHast(review) : undefined,
      status: toBookStatus(this.resource.status),
    }
  }
}

class CommunityLexiconCalendarEvent extends BaseTransformer<lexicon.community.lexicon.calendar.event.Main> {
  #context: RecordContext

  constructor(resource: lexicon.community.lexicon.calendar.event.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      event: toCalendarEvent(this.resource, this.#context),
      openUri: this.#context.uri,
    }
  }
}

class CommunityLexiconCalendarRsvp extends BaseTransformer<lexicon.community.lexicon.calendar.rsvp.Main> {
  toObject() {
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: this.resource.subject.uri,
      status: toRsvpStatus(this.resource.status),
    }
  }
}

class FyiAtstoreListingFavorite extends BaseTransformer<lexicon.fyi.atstore.listing.favorite.Main> {
  toObject() {
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: this.resource.subject,
    }
  }
}

class OrgTangledFeedStar extends BaseTransformer<lexicon.org.tangled.feed.star.Main> {
  toObject() {
    const { subject } = this.resource
    // Repositories have their own DIDs; other things are records.
    const isRepo = subject.$type === 'org.tangled.feed.star#repo'
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: isRepo
        ? toTangledUri(subject.identity, 'org.tangled.repo.manifest')
        : subject.record.uri,
      repo: isRepo ? subject.identity : undefined,
    }
  }
}

class OrgTangledGraphFollow extends BaseTransformer<lexicon.org.tangled.graph.follow.Main> {
  #context: RecordContext

  constructor(resource: lexicon.org.tangled.graph.follow.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    // Who is followed is the record key.
    const { rkey } = new AtUri(this.#context.uri)
    const subject = isDidString(rkey) ? rkey : undefined
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: subject ? toTangledUri(subject, 'org.tangled.actor.profile') : this.#context.uri,
      subject,
    }
  }
}

class OrgTangledRepoDeclaration extends BaseTransformer<lexicon.org.tangled.repo.declaration.Main> {
  #context: RecordContext

  constructor(resource: lexicon.org.tangled.repo.declaration.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    return {
      ...this.pick(this.resource, ['$type', 'repo']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: toTangledUri(this.resource.repo, 'org.tangled.repo.manifest'),
      // The record key is the lowercase name.
      slug: new AtUri(this.#context.uri).rkey,
    }
  }
}

class SiteStandardDocument extends BaseTransformer<lexicon.site.standard.document.Main> {
  #context: RecordContext

  constructor(resource: lexicon.site.standard.document.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const { content: rawContent } = this.resource
    // Leaflet, Offprint, and pckt supported for now; others use `textContent`.
    let content: Jsonify<Root> | undefined
    if (rawContent && lexicon.pub.leaflet.content.main.isTypeOf(rawContent)) {
      content = leafletToHast(rawContent, this.#context)
    } else if (rawContent && lexicon.app.offprint.content.main.isTypeOf(rawContent)) {
      content = offprintToHast(rawContent, this.#context)
    } else {
      const pckt = lexicon.blog.pckt.content.$ifMatches(rawContent)
      if (pckt) content = pcktToHast(pckt, this.#context)
    }
    // Don’t accidentally send giant trees.
    if (content) content = truncate(content, { ellipsis: '…', size: 4096 })

    const coverImage = this.resource.coverImage
      ? toBlobLocator(this.resource.coverImage, this.#context)
      : undefined

    return {
      ...this.pick(this.resource, [
        '$type',
        'contributors',
        'description',
        'path',
        'publishedAt',
        'site',
        'tags',
        'textContent',
        'title',
        'updatedAt',
      ]),
      content,
      coverImage,
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: this.#context.uri,
    }
  }
}

class SiteStandardGraphRecommend extends BaseTransformer<lexicon.site.standard.graph.recommend.Main> {
  toObject() {
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource)?.toISO(),
      openUri: this.resource.document,
    }
  }
}

class SiteStandardGraphSubscription extends BaseTransformer<lexicon.site.standard.graph.subscription.Main> {
  #context: RecordContext

  constructor(resource: lexicon.site.standard.graph.subscription.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const { rkey } = new AtUri(this.#context.uri)
    return {
      ...this.pick(this.resource, ['$type']),
      createdAt: toCreatedAt(this.resource, rkey)?.toISO(),
      openUri: this.resource.publication,
    }
  }
}

/**
 * @param did
 *   DID of a Tangled account or repository.
 * @param collection
 *   Collection of its main record.
 * @returns
 *   `at://` URI of that record, which Tangled opens.
 */
function toTangledUri(
  did: DidString,
  collection: 'org.tangled.actor.profile' | 'org.tangled.repo.manifest'
): AtUriString {
  return `at://${did}/${collection}/self`
}
