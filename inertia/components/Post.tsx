import clsx from 'clsx'
import { toString } from 'hast-util-to-string'
import type { AtUriString } from '@atproto/syntax'
import type { ReactNode } from 'react'
import type { BskyAppPost, BskyAppProfile } from '#services/bsky_app_service'
import { toShortUrl } from '#shared/url'
import type { Embed as EmbedData } from '#utils/embed'
import { ContentWarning } from '~/components/ContentWarning'
import { Embed } from '~/components/Embed'
import { NewTab } from '~/components/NewTab'
import { frame, frameLink } from '~/components/embed/frame'
import { RichText } from '~/components/RichText'
import { UserName } from '~/components/UserName'
import { Avatar } from '~/lib/avatar'
import { useT, type TPlain } from '~/lib/i18n'
import { LinksContext } from '~/utils/links'
import { useLauncher } from '~/utils/use_launcher'

/**
 * What of a post is shown.
 */
type Content = Pick<BskyAppPost, 'embed' | 'lang' | 'text' | 'warning'>

/**
 * Render a post by someone: who, then what.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function Post({
  parentPost,
  post,
  quotedPost,
}: {
  parentPost?: BskyAppPost | undefined
  post: Content & { author: BskyAppProfile | undefined }
  quotedPost?: BskyAppPost | undefined
}): ReactNode {
  return (
    <div>
      {parentPost ? <ParentPost post={parentPost} /> : undefined}
      <ContentWarning className="space-y-4" when={post.warning}>
        <Person user={post.author} />
        <PostContent post={post} quotedPost={quotedPost} />
      </ContentWarning>
    </div>
  )
}

/**
 * Render the post that a post replies to, as context:
 * small and muted above it, joined to its author by a line;
 * only the start of the text, as plain text, no media.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function ParentPost({ post }: { post: BskyAppPost }): ReactNode {
  const { t, tPlain } = useT()
  // Plain text on flowing lines: line breaks would use up the two lines.
  const text = toString({ type: 'root', children: post.text }).replace(/\s+/g, ' ').trim()
  const preview = text || (post.embed ? toMediaPreview(post.embed, tPlain) : undefined)

  return (
    <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 text-sm text-neutral-500 dark:text-neutral-400">
      <div className="flex flex-col items-center gap-1 pt-0.5 pb-1">
        <Avatar
          className="size-6 shrink-0 bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
          src={post.author.avatar}
        />
        <div aria-hidden="true" className="w-0.5 grow bg-neutral-200 dark:bg-neutral-700" />
      </div>
      <div className="min-w-0 space-y-1 pb-3">
        <Byline user={post.author} />
        {post.warning ? (
          <p className="italic">{t('activity.warning')}</p>
        ) : preview ? (
          <p className="line-clamp-2" lang={post.lang}>
            {preview}
          </p>
        ) : undefined}
      </div>
    </div>
  )
}

/**
 * Render a quoted post: in full, smaller, and in a card,
 * which opens it in the preferred app.
 * Only one level deep: of a quote in there, only the media is shown.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function QuotedPost({
  post,
  uri,
}: {
  post: BskyAppPost | undefined
  uri: AtUriString
}): ReactNode {
  const { t } = useT()
  const href = useLauncher(uri).choice?.[1]

  if (!post) {
    return (
      <p className={clsx(frame, 'p-3 text-sm text-neutral-500 dark:text-neutral-400')}>
        {t('activity.embed.quoting', {
          user() {
            return <UserName user={undefined} />
          },
        })}
      </p>
    )
  }

  return (
    // The link covers the card, so nothing in it links;
    // videos and galleries go on top, to play and scroll.
    <blockquote
      className={clsx(
        frame,
        'relative p-3 [&_[data-interactive]]:relative [&_[data-interactive]]:z-10',
        href && frameLink
      )}
    >
      <LinksContext value={false}>
        <ContentWarning className="space-y-3" when={post.warning}>
          <div className="flex items-center gap-2 text-sm text-neutral-500 dark:text-neutral-400">
            <Avatar
              className="size-6 shrink-0 bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
              src={post.author.avatar}
            />
            <Byline user={post.author} />
          </div>
          <PostContent
            className="text-sm"
            post={{ ...post, embed: post.embed?.type === 'record' ? post.embed.media : post.embed }}
          />
        </ContentWarning>
      </LinksContext>
      {href ? (
        <a className="absolute inset-0" href={href} rel="noopener noreferrer" target="_blank">
          <span className="sr-only">{t('activity.embed.openQuote')}</span>
          <NewTab icon={false} />
        </a>
      ) : undefined}
    </blockquote>
  )
}

/**
 * Render who on one line: display name, then handle.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function Byline({ user }: { user: BskyAppProfile }): ReactNode {
  return (
    <p className="min-w-0 truncate">
      <UserName user={user} />
      {/* Without display name, the name is the handle. */}
      {user.displayName ? <> @{user.handle}</> : undefined}
    </p>
  )
}

/**
 * Render the text and embed of a post;
 * see `ContentWarning` for labelled posts.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function PostContent({
  className = 'text-base',
  post,
  quotedPost,
}: {
  className?: string | undefined
  post: Content
  quotedPost?: BskyAppPost | undefined
}): ReactNode {
  const { embed, lang, text } = post

  return (
    <>
      {text.length > 0 ? (
        <RichText
          className={clsx(className, 'text-neutral-900 dark:text-white')}
          lang={lang}
          text={text}
        />
      ) : undefined}
      {embed ? <Embed embed={embed} quotedPost={quotedPost} /> : undefined}
    </>
  )
}

/**
 * Render someone.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function Person({ user }: { user: BskyAppProfile | undefined }): ReactNode {
  return (
    <div className="flex items-center gap-3">
      <Avatar
        className="size-10 shrink-0 bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
        src={user?.avatar}
      />
      <div className="min-w-0">
        <p className="text-sm text-neutral-900 dark:text-white">
          <UserName user={user} />
        </p>
        {user?.displayName ? (
          <p className="truncate text-sm text-neutral-500 dark:text-neutral-400">@{user.handle}</p>
        ) : undefined}
      </div>
    </div>
  )
}

/**
 * Describe media, for posts without text.
 *
 * @param embed
 *   Embed.
 * @param tPlain
 *   Translate.
 * @returns
 *   Title of a link card, alt text, or the kind of media.
 */
function toMediaPreview(embed: EmbedData, tPlain: TPlain): string {
  switch (embed.type) {
    case 'external':
      return embed.title || (embed.url ? toShortUrl(embed.url) : '')
    case 'gallery':
    case 'images':
      return embed.images.find((d) => d.alt)?.alt ?? tPlain('activity.embed.image')
    case 'record':
      return embed.media ? toMediaPreview(embed.media, tPlain) : tPlain('activity.embed.quote')
    case 'video':
      return embed.alt ?? tPlain('activity.embed.video')
    default:
      return ''
  }
}
