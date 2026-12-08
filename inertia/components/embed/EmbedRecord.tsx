import type { ReactNode } from 'react'
import type { BskyAppPost } from '#services/bsky_app_service'
import type { EmbedRecord } from '#utils/embed'
import { Embed } from '~/components/Embed'
import { QuotedPost } from '~/components/Post'

/**
 * Render a quote: media of the quoting post, then the quoted post.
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
  return (
    <div className="space-y-4">
      {embed.media ? <Embed embed={embed.media} /> : undefined}
      <QuotedPost post={quotedPost} />
    </div>
  )
}
