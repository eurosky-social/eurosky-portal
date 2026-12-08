import type { ReactNode } from 'react'
import type { BskyAppPost } from '#services/bsky_app_service'
import type { EmbedRecord } from '#utils/embed'
import { Embed } from '~/components/Embed'
import { QuotedPost } from '~/components/Post'

/**
 * Render a quote: media of the quoting post, then the quoted post;
 * next to each other if there is room.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function EmbedRecord({
  embed,
  quotedPost,
}: {
  embed: EmbedRecord
  quotedPost?: BskyAppPost | undefined
}): ReactNode {
  if (!embed.media) return <QuotedPost post={quotedPost} uri={embed.uri} />

  return (
    <div className="@container">
      <div className="grid items-start gap-4 @2xl:grid-cols-[repeat(2,minmax(0,28rem))]">
        <Embed embed={embed.media} />
        <QuotedPost post={quotedPost} uri={embed.uri} />
      </div>
    </div>
  )
}
