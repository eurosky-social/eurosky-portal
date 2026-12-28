import { type HttpContext, errors } from '@adonisjs/core/http'
import type { DidString } from '@atproto/lex'
import logger from '@adonisjs/core/services/logger'
import ActivityFeedViewed from '#events/activity_feed_viewed'
import activityService from '#services/activity_service'
import { AtStoreService } from '#services/atstore_service'
import { type BskyAppPost, type BskyAppProfile, BskyAppService } from '#services/bsky_app_service'
import { EventService } from '#services/event_service'
import { FavoriteService } from '#services/favorite_service'
import { type DocumentSite, PublicationService } from '#services/publication_service'
import { type TangledRepo, TangledService } from '#services/tangled_service'
import {
  type ActivityDetail,
  type SiteStandardDocumentDetail,
  default as ActivityTransformer,
} from '#transformers/activity_transformer'
import AppSummaryTransformer from '#transformers/app_summary_transformer'
import type { CalendarEvent } from '#utils/calendar_event'
import { activityDetailValidator, activityQueryValidator } from '#validators/activity'

type Related = {
  app?: ReturnType<AppSummaryTransformer['toObject']> | undefined
  document?: SiteStandardDocumentDetail | undefined
  event?: CalendarEvent | undefined
  parentPost?: BskyAppPost | undefined
  post?: BskyAppPost | undefined
  profile?: BskyAppProfile | undefined
  quotedPost?: BskyAppPost | undefined
  repo?: TangledRepo | undefined
  site?: DocumentSite | undefined
}

export default class ActivityController {
  #bskyApp = new BskyAppService()
  #events = new EventService()

  async show({ auth, inertia, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { did } = user
    const { after, kind, snapshot } = await request.validateUsing(activityQueryValidator)
    const ip = request.ip()
    const userAgent = request.header('user-agent')
    const result = await activityService.getRecords({
      after,
      did,
      ip,
      kind,
      snapshot,
      userAgent,
    })

    // Ignore partial reloads (frontend polls for backfill progress).
    if (!inertia.requestInfo().isPartialRequest) {
      // Not awaited: this should not add latency.
      ActivityFeedViewed.dispatch({ ip, state: result.state, userAgent }).catch((err: unknown) => {
        logger.warn({ err }, 'plausible: cannot track activity feed viewed')
      })
    }

    if (result.state === 'syncing') {
      return inertia.render('activity/show', { state: inertia.always(result.state) })
    }

    const props = {
      // Pages are appended on the client; tab switches reset them.
      activities: inertia.merge(result.activities).matchOn('uri'),
      counts: result.counts,
      kind: inertia.always(result.kind),
      // Function means it is not recomputed for partial reloads.
      async launcherApps() {
        const favorites = await new FavoriteService().getFavorites(user)
        return new AtStoreService().getLauncherApps(favorites)
      },
      next: inertia.always(result.next),
      snapshot: inertia.always(result.snapshot),
      state: inertia.always(result.state),
      total: inertia.always(result.total),
    }
    return inertia.render('activity/show', props)
  }

  async detail({ auth, inertia, request }: HttpContext) {
    const user = auth.getUserOrFail()
    const { did } = user

    const validated = await request.validateUsing(activityDetailValidator).catch(() => undefined)
    if (!validated) throw errors.E_HTTP_EXCEPTION.invoke('Not found', 404)
    const { collection, rkey } = validated.params

    const record = await activityService.getRecord(did, collection, rkey)
    if (!record) throw errors.E_HTTP_EXCEPTION.invoke('Not found', 404)
    const { pds, uri, value } = record
    const activity = new ActivityTransformer(value, { did, pds, uri }).toObject()
    const [related, favorites] = await Promise.all([
      this.#fetchRelated(activity, did),
      new FavoriteService().getFavorites(user),
    ])
    const launcherApps = await new AtStoreService().getLauncherApps(favorites)
    return inertia.render('activity/detail', { activity, launcherApps, ...related })
  }

  // Fetch what is interacted with.
  async #fetchRelated(activity: ActivityDetail, did: DidString): Promise<Related> {
    switch (activity.$type) {
      case 'app.bsky.feed.like':
      case 'app.bsky.feed.repost': {
        const post = await this.#bskyApp.getPost(activity.openUri)
        const [parentPost, quotedPost] = await Promise.all([
          post?.replyUri ? this.#bskyApp.getPost(post.replyUri) : undefined,
          post?.embed?.type === 'record' ? this.#bskyApp.getPost(post.embed.uri) : undefined,
        ])
        return { parentPost, post, quotedPost }
      }
      case 'app.bsky.feed.post': {
        const [parentPost, profile, quotedPost] = await Promise.all([
          activity.replyUri ? this.#bskyApp.getPost(activity.replyUri) : undefined,
          activity.replyUri ? this.#bskyApp.getProfile(did) : undefined,
          activity.embed?.type === 'record' ? this.#bskyApp.getPost(activity.embed.uri) : undefined,
        ])
        return { parentPost, profile, quotedPost }
      }
      case 'app.bsky.graph.follow':
      case 'org.tangled.graph.follow': {
        const profile = activity.subject
          ? await this.#bskyApp.getProfile(activity.subject)
          : undefined
        return { profile }
      }
      case 'fyi.atstore.listing.favorite': {
        const app = await new AtStoreService().getListing(activity.openUri).catch(() => undefined)
        return { app: app ? new AppSummaryTransformer(app).toObject() : undefined }
      }
      case 'community.lexicon.calendar.rsvp': {
        const event = await this.#events.getEvent(activity.openUri)
        return { event }
      }
      case 'org.tangled.feed.star':
      case 'org.tangled.repo.declaration': {
        const repo = activity.repo ? await new TangledService().getRepo(activity.repo) : undefined
        return { repo }
      }
      case 'site.standard.document': {
        const site = await new PublicationService().getDocumentSite(activity.site, activity.path)
        return { site }
      }
      case 'site.standard.graph.recommend': {
        const publications = new PublicationService()
        const document = await publications.getDocument(activity.openUri)
        const site = document
          ? await publications.getDocumentSite(document.site, document.path)
          : undefined
        return { document, site }
      }
      case 'site.standard.graph.subscription': {
        const site = await new PublicationService().getDocumentSite(activity.openUri, undefined)
        return { site }
      }
      default:
        return {}
    }
  }
}
