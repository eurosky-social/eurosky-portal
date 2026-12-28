import { ChevronLeftIcon } from '@heroicons/react/20/solid'
import { Head } from '@inertiajs/react'
import type { ReactNode } from 'react'
import type { LauncherApp } from '#services/atstore_service'
import { collectionKinds } from '#shared/activity'
import { apps } from '#shared/apps'
import type { BskyAppPost, BskyAppProfile } from '#services/bsky_app_service'
import type { DocumentSite } from '#services/publication_service'
import type { TangledRepo } from '#services/tangled_service'
import type { CalendarEvent as CalendarEventData } from '#utils/calendar_event'
import type { ActivityDetail, SiteStandardDocumentDetail } from '#transformers/activity_transformer'
import type { Data } from '@generated/data'
import { kindIcons } from '~/components/ActivityItem'
import { BookhiveBook } from '~/components/BookhiveBook'
import { CalendarEvent } from '~/components/CalendarEvent'
import { ContentWarning } from '~/components/ContentWarning'
import { OpenWith } from '~/components/OpenWith'
import { Person, Post, PostContent } from '~/components/Post'
import { DocumentSource, SiteStandardDocument } from '~/components/SiteStandardDocument'
import { UserName } from '~/components/UserName'
import { Avatar } from '~/lib/avatar'
import { Heading } from '~/lib/heading'
import { BackLink, Link } from '~/lib/link'
import { LocalDate } from '~/lib/local-date'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'
import { useLauncher } from '~/utils/use_launcher'

export default function ActivityDetailPage({
  activity,
  app,
  document,
  event,
  parentPost,
  post,
  profile,
  quotedPost,
  repo,
  site,
}: InertiaProps<{
  activity: ActivityDetail
  app?: Data.AppSummary | undefined
  document?: SiteStandardDocumentDetail | undefined
  event?: CalendarEventData | undefined
  launcherApps: Array<LauncherApp>
  parentPost?: BskyAppPost | undefined
  post?: BskyAppPost | undefined
  profile?: BskyAppProfile | undefined
  quotedPost?: BskyAppPost | undefined
  repo?: TangledRepo | undefined
  site?: DocumentSite | undefined
}>) {
  const { tPlain, t } = useT()
  const { app: launcher } = useLauncher(activity.openUri)
  let actions: ReactNode
  // What someone did.
  let summary: ReactNode
  // What they did it to.
  let subject: ReactNode

  const { $type } = activity
  const kind = collectionKinds[$type]
  const KindIcon = kindIcons[kind]
  const title = tPlain(`activity.type.${kind}`)

  switch ($type) {
    case 'app.bsky.feed.like':
    case 'app.bsky.feed.repost': {
      actions = <OpenWith uri={activity.openUri} />
      summary = t(
        $type === 'app.bsky.feed.repost'
          ? 'activity.detail.repostedPostBy'
          : 'activity.detail.likedPostBy',
        {
          user() {
            return <UserName user={post?.author} />
          },
        }
      )
      subject = post ? (
        <Post parentPost={parentPost} post={post} quotedPost={quotedPost} />
      ) : undefined
      break
    }
    case 'app.bsky.feed.post':
      actions = <OpenWith uri={activity.openUri} />
      summary = activity.replyUri
        ? t('activity.detail.repliedTo', {
            user() {
              return <UserName user={parentPost?.author} />
            },
          })
        : t('activity.item.post')
      subject = parentPost ? (
        <Post
          parentPost={parentPost}
          post={{ ...activity, author: profile }}
          quotedPost={quotedPost}
        />
      ) : (
        <ContentWarning className="space-y-4" when={activity.warning}>
          <PostContent post={activity} quotedPost={quotedPost} />
        </ContentWarning>
      )
      break
    case 'app.bsky.graph.follow':
    case 'org.tangled.graph.follow':
      actions = <OpenWith uri={activity.openUri} />
      summary = t('activity.detail.followed', {
        user() {
          return <UserName user={profile} />
        },
      })
      subject = profile ? <Person user={profile} /> : undefined
      break
    case 'buzz.bookhive.book':
      actions = <OpenWith uri={activity.openUri} />
      summary = t(`activity.item.book.${activity.status ?? 'other'}`)
      subject = <BookhiveBook book={activity} />
      break
    case 'community.lexicon.calendar.event':
      actions = <OpenWith uri={activity.openUri} />
      summary = t('activity.item.event')
      subject = <CalendarEvent event={activity.event} />
      break
    case 'community.lexicon.calendar.rsvp': {
      const status = activity.status ?? 'other'
      actions = <OpenWith uri={activity.openUri} />
      summary = event
        ? t(`activity.rsvp.${status}Named`, { name: event.name, strong })
        : t(`activity.rsvp.${status}`)
      subject = <CalendarEvent event={event} />
      break
    }
    case 'fyi.atstore.listing.favorite':
      summary = app
        ? t('activity.detail.favoriteApp', { name: app.listing.name, strong })
        : t('activity.item.favoriteApp')
      subject = app ? <AppSubject app={app} /> : undefined
      break
    case 'org.tangled.feed.star':
      actions = <OpenWith uri={activity.openUri} />
      summary = repo
        ? t('activity.detail.star', { name: repo.name, strong })
        : t('activity.item.star')
      subject = repo?.description ? <Text>{repo.description}</Text> : undefined
      break
    case 'org.tangled.repo.declaration':
      actions = <OpenWith uri={activity.openUri} />
      summary = t('activity.detail.repository', { name: repo?.name ?? activity.slug, strong })
      subject = repo?.description ? <Text>{repo.description}</Text> : undefined
      break
    case 'site.standard.document':
      actions = <OpenWith uri={activity.openUri} />
      summary = t('activity.item.article')
      subject = <SiteStandardDocument activity={activity} site={site} />
      break
    case 'site.standard.graph.recommend':
      actions = <OpenWith uri={activity.openUri} />
      summary = document
        ? t('activity.detail.recommend', { name: document.title, strong })
        : t('activity.item.recommend')
      subject = document ? <SiteStandardDocument activity={document} site={site} /> : undefined
      break
    case 'site.standard.graph.subscription':
      actions = <OpenWith uri={activity.openUri} />
      summary = site?.publication
        ? t('activity.detail.subscription', { name: site.publication.name, strong })
        : t('activity.item.subscription')
      subject = site ? <DocumentSource site={{ ...site, documentUrl: site.url }} /> : undefined
      break
    default:
      throw new Error(`Unsupported activity type: ${$type}`)
  }

  return (
    <div className="space-y-6">
      <Head title={title} />
      {/* Articles have their own titles. */}
      {$type === 'site.standard.document' || document ? undefined : (
        <h1 className="sr-only">{title}</h1>
      )}

      {/* Actions go on their own row on phones. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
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
        {actions ? <div className="ml-auto max-sm:basis-full">{actions}</div> : undefined}
      </div>

      {/* The activity, as in the list. */}
      <div className="flex items-center gap-3">
        <KindIcon
          aria-hidden="true"
          className="size-4 shrink-0 text-neutral-500 dark:text-neutral-400"
        />
        {launcher ? (
          <Avatar
            alt={launcher.name}
            className="size-7 shrink-0 bg-neutral-100 dark:bg-neutral-800"
            square
            src={launcher.iconUrl}
          />
        ) : undefined}
        <p className="text-sm text-neutral-900 dark:text-white">{summary}</p>
        <span className="ml-auto shrink-0 text-sm text-neutral-500 dark:text-neutral-400">
          <LocalDate value={activity.createdAt} />
        </span>
      </div>

      {/* What it was done to. */}
      {subject ? (
        <div className="space-y-4 border-t border-neutral-950/5 pt-6 dark:border-white/5">
          {subject}
        </div>
      ) : undefined}
    </div>
  )
}

/**
 * Render an app, linking to it if in our catalog.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function AppSubject({ app }: { app: Data.AppSummary }): ReactNode {
  const name = <span lang="en">{app.listing.name}</span>

  return (
    <div className="flex items-start gap-4">
      <Avatar
        className="size-16 shrink-0 bg-neutral-100 outline-none! dark:bg-neutral-800"
        square
        src={app.listing.iconUrl}
      />
      <div className="min-w-0">
        <Heading level={2}>
          {apps.some((d) => d.atUri === app.atUri) ? (
            <Link className="hover:underline" route="discover.app" routeParams={{ rkey: app.rkey }}>
              {name}
            </Link>
          ) : (
            name
          )}
        </Heading>
        <Text className="mt-1" lang="en">
          {app.listing.tagline}
        </Text>
      </div>
    </div>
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
