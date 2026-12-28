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
import { LocalDate } from '~/lib/local-date'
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
 * Render an activity: its kind, and a card with the app it opens in, a sentence,
 * and its text.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function ActivityItem({ activity }: { activity: ActivityRow }): ReactNode {
  const { collection, createdAt, uri } = activity
  const { host, rkey } = new AtUri(uri)
  const target = AtUri.make(host, collectionTargets[collection], 'self')
  const { app } = useLauncher(target.toString())
  const kind = collectionKinds[collection]
  const KindIcon = kindIcons[kind]

  return (
    <li className="flex items-start gap-3">
      <KindIcon
        aria-hidden="true"
        className="mt-5.5 size-4 shrink-0 text-neutral-500 dark:text-neutral-400"
      />
      <ClickableCard
        as={Link}
        className="grid min-w-0 grow grid-cols-[1.75rem_1fr_auto] grid-rows-[minmax(1.75rem,auto)] items-center gap-x-3 gap-y-1 p-4"
        route="activity.detail"
        routeParams={{ collection, rkey }}
      >
        {app ? (
          <Avatar
            alt={app.name}
            className="size-7 bg-neutral-100 dark:bg-neutral-800"
            square
            src={app.iconUrl}
          />
        ) : undefined}
        <p className="col-start-2 text-sm text-neutral-900 dark:text-white">
          <Summary activity={activity} />
        </p>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          <LocalDate short value={createdAt} />
        </span>
        {activity.text ? (
          <p className="col-start-2 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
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
    case 'fyi.atstore.listing.favorite':
      return t('activity.item.favoriteApp')
    case 'org.tangled.feed.star':
      return t('activity.item.star')
    case 'org.tangled.graph.follow':
      return t('activity.item.follow')
    case 'org.tangled.repo.declaration':
      return t('activity.item.repository')
    case 'site.standard.document':
      return t('activity.item.article')
    case 'site.standard.graph.recommend':
      return t('activity.item.recommend')
    case 'site.standard.graph.subscription':
      return t('activity.item.subscription')
  }
}
