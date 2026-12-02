import { ChevronLeftIcon } from '@heroicons/react/20/solid'
import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { LauncherApp } from '#services/atstore_service'
import { collectionKinds } from '#shared/activity'
import type { BskyAppPost, BskyAppProfile } from '#services/bsky_app_service'
import type { CalendarEvent as CalendarEventData } from '#utils/calendar_event'
import type { ActivityDetail } from '#transformers/activity_transformer'
import type { Data } from '@generated/data'
import { App } from '~/components/App'
import { BookhiveBook } from '~/components/BookhiveBook'
import { CalendarEvent } from '~/components/CalendarEvent'
import { Embed } from '~/components/Embed'
import { OpenWith } from '~/components/OpenWith'
import { RichText } from '~/components/RichText'
import { SiteStandardDocument } from '~/components/SiteStandardDocument'
import { UserName } from '~/components/UserName'
import { Avatar } from '~/lib/avatar'
import Card from '~/lib/card'
import { BackLink } from '~/lib/link'
import { RelativeTime } from '~/lib/relative-time'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'

export default function ActivityDetailPage({
  activity,
  app,
  event,
  post,
  profile,
  quotedPost,
}: InertiaProps<{
  activity: ActivityDetail
  app?: Data.AppSummary | undefined
  event?: CalendarEventData | undefined
  launcherApps: Array<LauncherApp>
  post?: BskyAppPost | undefined
  profile?: BskyAppProfile | undefined
  quotedPost?: BskyAppPost | undefined
}>) {
  const { tPlain, t } = useT()
  let actions: ReactNode
  let detail: ReactNode

  const { $type } = activity
  const title = tPlain(`activity.type.${collectionKinds[$type]}`)

  switch ($type) {
    case 'app.bsky.feed.like':
    case 'app.bsky.feed.repost': {
      actions = <OpenWith uri={activity.openUri} />
      detail = (
        <div className="flex items-start gap-3">
          {post?.author ? (
            <Avatar
              className="size-10 shrink-0 bg-amber-100 text-amber-700"
              src={post.author.avatar}
            />
          ) : undefined}
          <div>
            <p className="text-sm text-neutral-900 dark:text-white">
              {t(
                $type === 'app.bsky.feed.repost'
                  ? 'activity.detail.repostedPostBy'
                  : 'activity.detail.likedPostBy',
                {
                  user() {
                    return <UserName user={post?.author} />
                  },
                }
              )}
            </p>
            {post?.text ? (
              <p className="my-1 line-clamp-1 text-sm text-neutral-500 dark:text-neutral-400">
                {post.text}
              </p>
            ) : undefined}
          </div>
        </div>
      )
      break
    }
    case 'app.bsky.feed.post':
      actions = <OpenWith uri={activity.openUri} />
      detail = (
        <>
          <p className="text-sm text-neutral-900 dark:text-white">
            {activity.replyUri
              ? t('activity.detail.repliedTo', {
                  user() {
                    return <UserName user={post?.author} />
                  },
                })
              : t('activity.item.post')}
          </p>
          <RichText className="text-base text-neutral-900 dark:text-white" text={activity.text} />
          {activity.embed ? <Embed embed={activity.embed} quotedPost={quotedPost} /> : undefined}
        </>
      )
      break
    case 'app.bsky.graph.follow':
      actions = <OpenWith uri={activity.openUri} />
      detail = (
        <div className="flex items-center gap-3">
          {profile ? (
            <Avatar className="size-10 shrink-0 bg-amber-100 text-amber-700" src={profile.avatar} />
          ) : undefined}
          <p className="text-sm text-neutral-900 dark:text-white">
            {t('activity.detail.followed', {
              user() {
                return <UserName user={profile} />
              },
            })}
          </p>
        </div>
      )
      break
    case 'buzz.bookhive.book':
      actions = <OpenWith uri={activity.openUri} />
      detail = <BookhiveBook book={activity} />
      break
    case 'community.lexicon.calendar.event':
      actions = <OpenWith uri={activity.openUri} />
      detail = <CalendarEvent event={activity.event} summary={t('activity.item.event')} />
      break
    case 'community.lexicon.calendar.rsvp': {
      const status = activity.status ?? 'other'
      actions = <OpenWith uri={activity.openUri} />
      detail = (
        <CalendarEvent
          event={event}
          summary={
            event
              ? t(`activity.rsvp.${status}Named`, { name: event.name, strong })
              : t(`activity.rsvp.${status}`)
          }
        />
      )
      break
    }
    case 'fyi.atstore.listing.favorite':
      detail = (
        <>
          <p className="text-sm text-neutral-900 dark:text-white">
            {app
              ? t('activity.detail.favoriteApp', { name: app.listing.name, strong })
              : t('activity.item.favoriteApp')}
          </p>
          {app ? (
            <ul className="grid max-w-md grid-cols-1">
              <App app={app} />
            </ul>
          ) : undefined}
        </>
      )
      break
    case 'site.standard.document':
      actions = <OpenWith uri={activity.openUri} />
      detail = (
        <>
          <p className="text-sm text-neutral-900 dark:text-white">{t('activity.item.article')}</p>
          <SiteStandardDocument activity={activity} />
        </>
      )
      break
    default:
      throw new Error(`Unsupported activity type: ${$type}`)
  }

  return (
    <Card className="p-4 sm:p-8">
      <Head title={title} />
      {/* Articles have their own titles. */}
      {$type === 'site.standard.document' ? undefined : <h1 className="sr-only">{title}</h1>}

      {/* Actions go on their own row on phones. */}
      <div className="mb-8 flex flex-wrap items-center gap-x-4 gap-y-3">
        <nav
          aria-label={tPlain('common.breadcrumb')}
          className="text-sm text-neutral-500 dark:text-neutral-400"
        >
          <BackLink
            className="hover:text-neutral-700 dark:hover:text-neutral-300"
            route="activity.show"
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4 inline-block" />
            {t('sidebar.activity')}
          </BackLink>
          {' / '}
          <span aria-current="page">{title}</span>
        </nav>
        <span className="ml-auto text-sm text-neutral-500 dark:text-neutral-400">
          <RelativeTime value={activity.createdAt} />
        </span>
        {actions ? <div className="max-sm:basis-full">{actions}</div> : undefined}
      </div>

      <div className="mt-6 space-y-4">{detail}</div>
    </Card>
  )
}

/**
 * @param chunks
 *   Name in a sentence.
 * @returns
 *   Bold name.
 */
function strong(chunks: Array<ReactNode>): ReactNode {
  return <strong className="font-semibold">{chunks}</strong>
}
