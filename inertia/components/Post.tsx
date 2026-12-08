import clsx from 'clsx'
import { toString } from 'hast-util-to-string'
import type { ReactNode } from 'react'
import type { BskyAppPost, BskyAppProfile } from '#services/bsky_app_service'
import { ContentWarning } from '~/components/ContentWarning'
import { Embed } from '~/components/Embed'
import { RichText } from '~/components/RichText'
import { UserName } from '~/components/UserName'
import { Avatar } from '~/lib/avatar'
import { useT } from '~/lib/i18n'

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
  const { t } = useT()
  // Plain text on flowing lines: line breaks would use up the two lines.
  const preview = toString({ type: 'root', children: post.text }).replace(/\s+/g, ' ').trim()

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
 * Render a quoted post: in full, smaller, and in a card.
 * Only one level deep: of a quote in there, only the media is shown.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function QuotedPost({ post }: { post: BskyAppPost | undefined }): ReactNode {
  const { t } = useT()

  if (!post) {
    return (
      <p className="rounded-lg border border-neutral-200 p-4 text-sm text-neutral-500 dark:border-neutral-700 dark:text-neutral-400">
        {t('activity.embed.quoting', {
          user() {
            return <UserName user={undefined} />
          },
        })}
      </p>
    )
  }

  return (
    <blockquote className="rounded-lg border border-neutral-200 p-4 dark:border-neutral-700">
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
