import type { SupportedCollection } from '#utils/activity'

/**
 * Kind of activity.
 */
export type ActivityKind = (typeof activityKinds)[number]

/**
 * Kind of activity or all.
 */
export type ActivityTab = ActivityKind | 'all'

/**
 * Activities per page.
 */
export const activityPageSize = 48

/**
 * Kinds of activity, in display order:
 * what you made, then how you reacted to others.
 */
export const activityKinds = ['post', 'article', 'rsvp', 'repost', 'like', 'follow'] as const

/**
 * Tabs, in display order.
 */
export const activityTabs = ['all', ...activityKinds] as const

/**
 * Kind of each collection.
 */
export const collectionKinds = {
  'app.bsky.feed.like': 'like',
  'app.bsky.feed.post': 'post',
  'app.bsky.feed.repost': 'repost',
  'app.bsky.graph.follow': 'follow',
  'community.lexicon.calendar.rsvp': 'rsvp',
  'site.standard.document': 'article',
} as const satisfies Record<SupportedCollection, ActivityKind>

/**
 * Max activities per person, across all collections;
 * older ones are pruned (see `ActivityService#prune`).
 */
export const maxActivitiesPerUser = 5000
