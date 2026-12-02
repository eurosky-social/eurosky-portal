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
export const activityKinds = ['post', 'review', 'repost', 'like', 'follow'] as const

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
  'buzz.bookhive.book': 'review',
  'community.lexicon.calendar.event': 'post',
  'community.lexicon.calendar.rsvp': 'like',
  'site.standard.document': 'post',
} as const satisfies Record<SupportedCollection, ActivityKind>

/**
 * What each collection points at;
 * `undefined` for a profile.
 */
export const collectionTargets = {
  'app.bsky.feed.like': 'app.bsky.feed.post',
  'app.bsky.feed.post': 'app.bsky.feed.post',
  'app.bsky.feed.repost': 'app.bsky.feed.post',
  'app.bsky.graph.follow': undefined,
  'buzz.bookhive.book': 'buzz.bookhive.catalogBook',
  'community.lexicon.calendar.event': 'community.lexicon.calendar.event',
  'community.lexicon.calendar.rsvp': 'community.lexicon.calendar.event',
  'site.standard.document': 'site.standard.document',
} as const satisfies Record<SupportedCollection, string | undefined>

/**
 * Max activities per person, across all collections;
 * older ones are pruned (see `ActivityService#prune`).
 */
export const maxActivitiesPerUser = 5000
