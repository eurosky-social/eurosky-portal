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
  'fyi.atstore.listing.favorite': 'like',
  'org.tangled.feed.star': 'like',
  'org.tangled.graph.follow': 'follow',
  'org.tangled.repo.declaration': 'post',
  'site.standard.document': 'post',
  'site.standard.graph.recommend': 'like',
  'site.standard.graph.subscription': 'follow',
} as const satisfies Record<SupportedCollection, ActivityKind>

/**
 * What each collection points at, to find the apps that open such records.
 */
export const collectionTargets = {
  'app.bsky.feed.like': 'app.bsky.feed.post',
  'app.bsky.feed.post': 'app.bsky.feed.post',
  'app.bsky.feed.repost': 'app.bsky.feed.post',
  'app.bsky.graph.follow': 'app.bsky.actor.profile',
  'buzz.bookhive.book': 'buzz.bookhive.catalogBook',
  'community.lexicon.calendar.event': 'community.lexicon.calendar.event',
  'community.lexicon.calendar.rsvp': 'community.lexicon.calendar.event',
  'fyi.atstore.listing.favorite': 'fyi.atstore.listing.detail',
  'org.tangled.feed.star': 'org.tangled.repo.manifest',
  'org.tangled.graph.follow': 'org.tangled.actor.profile',
  'org.tangled.repo.declaration': 'org.tangled.repo.manifest',
  'site.standard.document': 'site.standard.document',
  'site.standard.graph.recommend': 'site.standard.document',
  'site.standard.graph.subscription': 'site.standard.publication',
} as const satisfies Record<SupportedCollection, string>

/**
 * Max activities per person, across all collections;
 * older ones are pruned (see `ActivityService#prune`).
 */
export const maxActivitiesPerUser = 5000
