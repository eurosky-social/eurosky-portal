import { Heart, type LucideIcon, MessageSquareText, Repeat2, Star, UserPlus } from 'lucide-react'
import { AtUri } from '@atproto/syntax'
import type { ReactNode } from 'react'
import type { ActivityRow } from '#services/activity_service'
import { type ActivityKind, collectionKinds, collectionTargets } from '#shared/activity'
import { toBookStatus } from '#shared/book'
import { toRsvpStatus } from '#shared/rsvp'
import { Avatar } from '~/lib/avatar'
import { ClickableCard } from '~/lib/card'
import { useT } from '~/lib/i18n'
import { Link } from '~/lib/link'
import { RelativeTime } from '~/lib/relative-time'
import { useLauncher } from '~/utils/use_launcher'

/**
 * Icon of each kind, also used by the tabs.
 */
export const kindIcons = {
  follow: UserPlus,
  like: Heart,
  post: MessageSquareText,
  repost: Repeat2,
  review: Star,
} satisfies Record<ActivityKind, LucideIcon>

/**
 * Render an activity: the app it opens in, its kind, and a sentence.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function ActivityItem({ activity }: { activity: ActivityRow }): ReactNode {
  const { collection, createdAt, uri } = activity
  const { t } = useT()
  const { host, rkey } = new AtUri(uri)
  const target = collectionTargets[collection]
  const { choice, launcherApps } = useLauncher(
    (target ? AtUri.make(host, target, 'a') : AtUri.make(host)).toString()
  )
  const app = launcherApps.find((d) => d.atUri === choice?.[0])
  const kind = collectionKinds[collection]
  const KindIcon = kindIcons[kind]

  return (
    <li>
      <ClickableCard
        as={Link}
        className="block w-full p-4"
        route="activity.detail"
        routeParams={{ collection, rkey }}
      >
        <div className="flex items-center gap-3">
          {app ? (
            <Avatar
              alt={app.name}
              className="size-7 bg-neutral-100 dark:bg-neutral-800"
              square
              src={app.iconUrl}
            />
          ) : undefined}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-stone-mid px-3 py-0.5 text-sm font-medium text-ink dark:border-neutral-700 dark:text-white">
            <KindIcon aria-hidden="true" className="size-3.5" />
            {t(`activity.type.${kind}`)}
          </span>
          <span className="ml-auto text-sm text-neutral-500 dark:text-neutral-400">
            <RelativeTime value={createdAt} />
          </span>
        </div>
        <p className="mt-2 text-sm">
          <Summary activity={activity} />
        </p>
        {activity.text ? (
          <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
            {activity.text}
          </p>
        ) : undefined}
      </ClickableCard>
    </li>
  )
}

/**
 * Render what someone did.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function Summary({ activity }: { activity: ActivityRow }): ReactNode {
  const { status } = activity
  const { t } = useT()

  switch (activity.collection) {
    case 'app.bsky.feed.like':
      return t('activity.item.like')
    case 'app.bsky.feed.post':
      return t(status === 'reply' ? 'activity.item.reply' : 'activity.item.post')
    case 'app.bsky.feed.repost':
      return t('activity.item.repost')
    case 'app.bsky.graph.follow':
      return t('activity.item.follow')
    case 'buzz.bookhive.book':
      return t(`activity.item.book.${toBookStatus(status) ?? 'other'}`)
    case 'community.lexicon.calendar.event':
      return t('activity.item.event')
    case 'community.lexicon.calendar.rsvp':
      return t(`activity.rsvp.${toRsvpStatus(status) ?? 'other'}`)
    case 'site.standard.document':
      return t('activity.item.article')
  }
}
