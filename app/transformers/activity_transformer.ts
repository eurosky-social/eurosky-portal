import { BaseTransformer } from '@adonisjs/core/transformers'
import type { AtUriString } from '@atproto/lex'
import { ifAtUriString } from '@atproto/syntax'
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
import { toHast as bskyRichtextToHast } from '#utils/bsky_richtext'
import { toHast as leafletToHast } from '#utils/leaflet'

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
      case 'site.standard.document':
        return new SiteStandardDocument(resource, this.#context).toObject()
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
      openUri,
      replyUri,
      text,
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

class SiteStandardDocument extends BaseTransformer<lexicon.site.standard.document.Main> {
  #context: RecordContext

  constructor(resource: lexicon.site.standard.document.Main, context: RecordContext) {
    super(resource)
    this.#context = context
  }

  toObject() {
    const { content: rawContent } = this.resource
    // Only leaflet supported for now.
    let content: Jsonify<Root> | undefined =
      rawContent && lexicon.pub.leaflet.content.main.isTypeOf(rawContent)
        ? leafletToHast(rawContent, this.#context)
        : undefined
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
        'publishedAt',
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
