import type { AtUriString, BlobRef } from '@atproto/lex'
import { sanitizeUri } from 'micromark-util-sanitize-uri'
import * as lexicon from '#lexicons/index'
import { type BlobLocator, type Context, toBlobLocator } from '#utils/blob'

type LexiconEmbed = NonNullable<lexicon.app.bsky.feed.post.Main['embed']>
type LexiconExternal = lexicon.app.bsky.embed.external.Main
type LexiconGallery = lexicon.app.bsky.embed.gallery.Main
type LexiconMedia = LexiconRecordWithMedia['media']
type LexiconImages = lexicon.app.bsky.embed.images.Main
type LexiconRecord = lexicon.app.bsky.embed.record.Main
type LexiconRecordWithMedia = lexicon.app.bsky.embed.recordWithMedia.Main
type LexiconVideo = lexicon.app.bsky.embed.video.Main

const allowedProtocols = /^https?$/i

export type AspectRatio = {
  height: number
  width: number
}

export type Embed = Media | EmbedRecord

export type External = {
  description: string
  thumbnail: BlobLocator | undefined
  title: string
  type: 'external'
  /**
   * URL, if `http:` or `https:`.
   */
  url: string | undefined
}

/**
 * Images in a sequence, to scroll through (such as a panorama).
 */
export type Gallery = {
  images: Array<Image>
  type: 'gallery'
}

export type Images = {
  images: Array<Image>
  type: 'images'
}

export type Image = {
  alt: string
  aspectRatio: AspectRatio | undefined
  blob: BlobLocator
}

export type Media = External | Gallery | Images | Unknown | Video

export type EmbedRecord = {
  media: Media | undefined
  type: 'record'
  uri: AtUriString
}

export type Unknown = {
  type: 'unknown'
}

export type Video = {
  alt: string | undefined
  /**
   * Whether it is an animation (presented as a GIF):
   * looping, muted, playing by itself.
   */
  animated: boolean
  aspectRatio: AspectRatio | undefined
  blob: BlobLocator
  captions: Array<{ blob: BlobLocator; lang: string }>
  type: 'video'
}

/**
 * Turn a lexicon value into a renderable value.
 *
 * @param value
 *   Value.
 * @param context
 *   DID + PDS, if known;
 *   without it there is no media, as that is on the PDS.
 * @returns
 *   Normalized embed, if any.
 */
export function toEmbed(value: LexiconEmbed, context: Context | undefined): Embed | undefined {
  if (lexicon.app.bsky.embed.record.main.isTypeOf(value)) {
    return recordToEmbed(value)
  }

  if (lexicon.app.bsky.embed.recordWithMedia.main.isTypeOf(value)) {
    return recordWithMediaToEmbed(value, context)
  }

  return context ? mediaToEmbed(value, context) : undefined
}

function externalToEmbed(value: LexiconExternal, context: Context): External {
  return {
    description: value.external.description,
    thumbnail: value.external.thumb ? toBlobLocator(value.external.thumb, context) : undefined,
    title: value.external.title,
    type: 'external',
    url: sanitizeUri(value.external.uri, allowedProtocols) || undefined,
  }
}

function galleryToEmbed(value: LexiconGallery, context: Context): Gallery {
  const images: Array<Image> = []

  for (const item of value.items) {
    if (lexicon.app.bsky.embed.gallery.image.isTypeOf(item)) {
      images.push(toImage(item, context))
    }
  }

  return { images, type: 'gallery' }
}

function imagesToEmbed(value: LexiconImages, context: Context): Images {
  return {
    images: value.images.map((image) => toImage(image, context)),
    type: 'images',
  }
}

function mediaToEmbed(value: LexiconMedia, context: Context): Media {
  if (lexicon.app.bsky.embed.external.main.isTypeOf(value)) {
    return externalToEmbed(value, context)
  }

  if (lexicon.app.bsky.embed.images.main.isTypeOf(value)) {
    return imagesToEmbed(value, context)
  }

  if (lexicon.app.bsky.embed.video.main.isTypeOf(value)) {
    return videoToEmbed(value, context)
  }

  if (lexicon.app.bsky.embed.gallery.main.isTypeOf(value)) {
    return galleryToEmbed(value, context)
  }

  return unknownToEmbed()
}

function recordToEmbed(value: LexiconRecord): EmbedRecord {
  return { media: undefined, type: 'record', uri: value.record.uri }
}

function recordWithMediaToEmbed(
  value: LexiconRecordWithMedia,
  context: Context | undefined
): EmbedRecord {
  const media = context ? mediaToEmbed(value.media, context) : undefined
  return { media, type: 'record', uri: value.record.record.uri }
}

function toImage(
  value: { alt: string; aspectRatio?: AspectRatio | undefined; image: BlobRef },
  context: Context
): Image {
  return {
    alt: value.alt,
    aspectRatio: value.aspectRatio,
    blob: toBlobLocator(value.image, context),
  }
}

function unknownToEmbed(): Unknown {
  return { type: 'unknown' }
}

function videoToEmbed(value: LexiconVideo, context: Context): Video {
  return {
    alt: value.alt || undefined,
    animated: value.presentation === 'gif',
    aspectRatio: value.aspectRatio,
    blob: toBlobLocator(value.video, context),
    captions: (value.captions ?? []).map((d) => ({
      blob: toBlobLocator(d.file, context),
      lang: d.lang,
    })),
    type: 'video',
  }
}
