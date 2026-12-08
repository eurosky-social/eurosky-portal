import { type HttpContext, errors } from '@adonisjs/core/http'
import { asAtUriString } from '@atproto/syntax'
import { AtStoreService } from '#services/atstore_service'
import {
  type FavoriteAction,
  type FavoriteIntent,
  FavoriteService,
  isScopeMissingError,
} from '#services/favorite_service'
import AppsTransformer from '#transformers/apps_transformer'
import AppTransformer from '#transformers/app_transformer'
import { createState, favoriteScope, parseScopes, serializeScopes } from '#utils/oauth'
import { flashSessionValue, putSessionValue } from '#utils/session'
import { captureException } from '#utils/telemetry'
import { appValidator } from '#validators/apps'

export default class DiscoverController {
  async apps({ auth, inertia }: HttpContext) {
    const atstore = new AtStoreService()
    const apps = await atstore.getApps()
    const favorites = auth.user ? await new FavoriteService().getFavorites(auth.user) : undefined

    // Shows favorites; history is cleared when they change.
    if (favorites) inertia.encryptHistory()

    return inertia.render('apps/show', {
      ...new AppsTransformer({ apps }).toObject(),
      favorites,
    })
  }

  async app({ auth, inertia, request }: HttpContext) {
    const { params } = await request.validateUsing(appValidator)
    const atstore = new AtStoreService()
    const app = await atstore.getApp(params.rkey)

    if (!app) throw errors.E_HTTP_EXCEPTION.invoke('Not found', 404)

    const favorites = auth.user ? await new FavoriteService().getFavorites(auth.user) : undefined

    // Shows favorites; history is cleared when they change.
    if (favorites) inertia.encryptHistory()

    return inertia.render('apps/detail', {
      app: AppTransformer.transform(app),
      favorite: favorites ? favorites.includes(asAtUriString(app.atUri)) : undefined,
    })
  }

  async favorite(ctx: HttpContext) {
    return this.#toggle(ctx, 'favorite')
  }

  async unfavorite(ctx: HttpContext) {
    return this.#toggle(ctx, 'unfavorite')
  }

  /**
   * Favorite or unfavorite;
   * asks for {@linkcode favoriteScope} if needed.
   */
  async #toggle(
    { auth, i18n, inertia, logger, oauth, request, response, session }: HttpContext,
    action: FavoriteAction
  ) {
    const user = auth.getUserOrFail()
    const { params } = await request.validateUsing(appValidator)
    const atstore = new AtStoreService()
    const app = await atstore.getApp(params.rkey)

    if (!app) {
      return response.notFound()
    }

    const subject = asAtUriString(app.atUri)

    try {
      await new FavoriteService()[action](user, subject)
      // Pages showing favorites are now stale in history.
      flashSessionValue(session, 'clearHistory', true)
    } catch (err) {
      if (isScopeMissingError(err)) {
        const intent: FavoriteIntent = { action, did: user.did, subject }
        putSessionValue(session, 'favorite_intent', intent)
        session.setIntendedUrl(response.redirect().getPreviousUrl('/apps'))

        const { scope } = await user.getTokenInfo()
        const authorizationUrl = await oauth.authorize(user.did, {
          scope: serializeScopes(parseScopes(scope).add(favoriteScope)),
          state: createState(session),
          ui_locales: i18n.locale,
        })

        return inertia.location(authorizationUrl)
      }

      logger.error({ err }, 'favorites: cannot %s `%s`', action, subject)
      captureException(err, {
        extra: { action, subject },
        tags: { component: 'favorites' },
      })
      flashSessionValue(session, 'errorMessage', { key: 'apps.favoriteFailed' })
    }

    return response.redirect().back()
  }
}
