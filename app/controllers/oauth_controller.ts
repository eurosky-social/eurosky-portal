import string from '@adonisjs/core/helpers/string'
import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import type { I18n } from '@adonisjs/i18n'
import { ActorResolutionError } from '@atcute/identity-resolver'
import type { DidString } from '@atproto/lex'
import { OAuthCallbackError } from '@atproto/oauth-client-node'
import { AtprotoUser } from '@thisismissem/adonisjs-atproto-oauth'
import { DateTime } from 'luxon'
import env from '#start/env'
import Account from '#models/account'
import AuthFlowCompleted from '#events/auth_flow_completed'
import AuthFlowStarted from '#events/auth_flow_started'
import AuthLoggedOut from '#events/auth_logged_out'
import { type FavoriteIntent, FavoriteService } from '#services/favorite_service'
import IdentityService from '#services/identity_service'
import { PdsApiError, PdsBrowser } from '#services/pds_browser'
import { loginRequestValidator, signupRequestValidator } from '#validators/oauth'
import { createFieldError } from '#utils/errors'
import { hostName, hosts } from '#shared/hosts'
import { rememberAccount } from '#utils/last_accounts'
import { oauth2Callback } from '#controllers/oauth2_controller'
import oauth2Service from '#services/oauth2_service'
import {
  createState,
  getHandleDomains,
  importScopes,
  loginScopes,
  parseScopes,
  serializeScopes,
} from '#utils/oauth'
import {
  flashSessionValue,
  forgetSessionValue,
  pullSessionValue,
  putSessionValue,
} from '#utils/session'
import { captureException, captureMessage } from '#utils/telemetry'
import { upsert } from '#utils/database'

const oauthServerUrl = env.get('OAUTH_SERVICE')
const handleDomains = getHandleDomains()

const KNOWN_OAUTH_ERRORS = [
  'login_required',
  'invalid_scope',
  'invalid_authorization_details',
  'consent_required',
  'invalid_request',
  'server_error',
  'account_selection_required',
  'access_denied',
  'invalid_grant',
]

const self = hostName(oauthServerUrl)
const WELL_KNOWN_HANDLE_DOMAINS = [...hosts]
  .filter(([domain, name]) => name !== self && !handleDomains.includes('.' + domain))
  .map(([domain]) => '.' + domain)

export default class OAuthController {
  /**
   * Log in with a password:
   * sign the browser in to the colocated PDS,
   * then get a session of the portal on the PDS for that account,
   * all without leaving the portal.
   */
  async login(ctx: HttpContext) {
    const { i18n, logger, oauth, request, response, session } = ctx
    const { code, identifier, password } = await request.validateUsing(loginRequestValidator)
    const ip = request.ip()
    const userAgent = request.header('user-agent')

    checkElsewhere(identifier, i18n)

    // Drop stale flows.
    forgetSessionValue(session, 'favorite_intent')
    forgetSessionValue(session, 'import_scopes_intent')
    forgetSessionValue(session, 'oauth2_intent')

    AuthFlowStarted.dispatch({ ip, source: 'login', userAgent }).catch((err: unknown) => {
      logger.warn({ err }, 'plausible: cannot track auth flow login started')
    })

    const browser = PdsBrowser.from(ctx)
    let did: DidString

    try {
      did = await browser.signIn({
        emailOtp: code || undefined,
        identifier,
        locale: i18n.locale,
        password,
      })
    } catch (err) {
      // Signing in may have changed cookies (such as rotated ones).
      browser.relay(response)

      if (err instanceof PdsApiError && err.error === 'second_authentication_factor_required') {
        throw createFieldError('code', '', i18n.t('oauth.codeRequired', { hint: err.hint ?? '' }), {
          old_identifier: identifier,
        })
      }

      if (err instanceof PdsApiError && err.status < 500) {
        logger.info({ err }, 'oauth: cannot sign in to pds')
        throw code
          ? createFieldError('code', '', i18n.t('oauth.invalidCode'), {
              old_identifier: identifier,
            })
          : createFieldError('identifier', identifier, i18n.t('oauth.invalidCredentials'))
      }

      logger.error({ err }, 'oauth: cannot sign in to pds')
      captureException(err, { tags: { component: 'oauth' }, extra: { source: 'login' } })
      throw createFieldError('identifier', identifier, i18n.t('oauth.unknownError'))
    }

    try {
      // Ask for the scopes of connected services too, as they import with
      // this session.
      const scopes = new Set(loginScopes)
      if (await oauth2Service.hasConnections(did)) {
        for (const scope of importScopes) scopes.add(scope)
      }

      const state = string.random(32)
      const authorizationUrl = await oauth.authorize(did, {
        scope: serializeScopes(scopes),
        state,
        ui_locales: i18n.locale,
      })
      const client = await app.container.make('atproto.oauth.client')
      const result = await client.client.callback(await browser.authorize(authorizationUrl, did))
      if (result.state !== state) throw new StateMismatchError()

      browser.relay(response)
      return await this.#completeLogin(ctx, new AtprotoUser(result.session), 'login')
    } catch (err) {
      browser.relay(response)
      logger.error({ err }, 'oauth: cannot get a session on the pds after signing in')
      captureException(err, { tags: { component: 'oauth' }, extra: { source: 'login' } })

      AuthFlowCompleted.dispatch({ ip, outcome: 'error', source: 'login', userAgent }).catch(
        (cause: unknown) => {
          logger.warn({ err: cause }, 'plausible: cannot track auth flow error')
        }
      )

      throw createFieldError('identifier', identifier, i18n.t('oauth.loginFailed'))
    }
  }

  async signup({ i18n, inertia, logger, oauth, request, session }: HttpContext) {
    await request.validateUsing(signupRequestValidator)

    // Drop stale flows.
    forgetSessionValue(session, 'favorite_intent')
    forgetSessionValue(session, 'import_scopes_intent')
    forgetSessionValue(session, 'oauth2_intent')
    putSessionValue(session, 'source', 'signup')
    putSessionValue(session, 'terms_accepted', DateTime.now().toISO())

    // This only makes sense when accepting user input for the oauthServerUrl,
    // which was what we originally had for sign-up, but that isn't the case in
    // deployed servers, where we lock to a specific OAuth Service
    //
    // const registrationSupported = await oauth.canRegister(oauthServerUrl)
    // if (!registrationSupported) {
    // // Handle registration not supported, this should never be the case for Eurosky:
    //   return response.abort('Registration not supported')
    // }

    try {
      const authorizationUrl = await oauth.register(oauthServerUrl, {
        scope: loginScopes.join(' '),
        state: createState(session),
        ui_locales: i18n.locale,
      })

      AuthFlowStarted.dispatch({
        ip: request.ip(),
        source: 'signup',
        userAgent: request.header('user-agent'),
      }).catch((err: unknown) => {
        logger.warn({ err }, 'plausible: cannot track auth flow signup started')
      })

      inertia.location(authorizationUrl)
    } catch (err) {
      captureException(err, {
        tags: { component: 'oauth' },
        extra: { source: 'signup' },
      })

      logger.error(err, 'Error starting AT Protocol OAuth flow')
      throw err
    }
  }

  /**
   * Log out of the portal and sign the browser out of the PDS.
   */
  async logout(ctx: HttpContext) {
    const { auth, oauth, session, request, response, logger } = ctx
    const { did } = auth.getUserOrFail()
    const connected = await oauth2Service.hasConnections(did)

    // If connected services import with the session, keep the oauth session.
    if (!connected) {
      await oauth.logout(did)
    }

    const browser = PdsBrowser.from(ctx)
    await browser.signOut(did).catch((err: unknown) => {
      logger.warn({ did, err }, 'oauth: cannot sign out of pds')
    })
    browser.relay(response)

    await auth.use('web').logout()

    AuthLoggedOut.dispatch({
      ip: request.ip(),
      userAgent: request.header('user-agent'),
    }).catch((err: unknown) => {
      logger.warn({ err }, 'plausible: cannot track logged out')
    })

    session.clear()

    return response.redirect().toRoute('home')
  }

  async callback(ctx: HttpContext) {
    const oauthState = pullSessionValue(ctx.session, 'oauth_state')

    const favoriteIntent = pullSessionValue(ctx.session, 'favorite_intent')
    if (favoriteIntent) return this.#favoriteCallback(ctx, favoriteIntent, oauthState)

    const importScopesIntent = pullSessionValue(ctx.session, 'import_scopes_intent')
    if (importScopesIntent) return this.#importScopesCallback(ctx, oauthState)

    const oauth2Intent = pullSessionValue(ctx.session, 'oauth2_intent')
    if (oauth2Intent) return oauth2Callback(ctx, oauth2Intent, oauthState)

    return this.#loginCallback(ctx, oauthState)
  }

  /**
   * Finish favoriting after asking for more scopes,
   * whether granted or not.
   *
   * See `DiscoverController`.
   */
  async #favoriteCallback(
    { logger, oauth, response, session }: HttpContext,
    intent: FavoriteIntent,
    oauthState: string | undefined
  ) {
    try {
      const { state, user } = await oauth.handleCallback()

      if (!oauthState || oauthState !== state) {
        throw new Error('OAuth state does not match this session')
      }

      // Another account was chosen.
      // It is not logged in here.
      if (user.did !== intent.did) {
        flashSessionValue(session, 'errorMessage', { key: 'apps.favoriteOtherAccount' })
        return response.redirect().toIntended('/apps')
      }

      await new FavoriteService()[intent.action](user, intent.subject)
      // Pages showing favorites are now stale in history.
      flashSessionValue(session, 'clearHistory', true)
    } catch (err) {
      const denied =
        err instanceof OAuthCallbackError &&
        err.params.get('error')?.toLowerCase() === 'access_denied'

      if (!denied) {
        logger.error({ err }, 'favorites: cannot finish %s after oauth', intent.action)
        captureException(err, {
          extra: { action: intent.action, subject: intent.subject },
          tags: { component: 'favorites' },
        })
      }

      flashSessionValue(session, 'errorMessage', {
        key: denied ? 'apps.favoriteDenied' : 'apps.favoriteFailed',
      })
    }

    return response.redirect().toIntended('/apps')
  }

  /**
   * Finish asking for the scopes of connected services after logging in,
   * whether granted or not.
   *
   * See `#importScopesUrl`.
   */
  async #importScopesCallback(
    { auth, logger, oauth, response, session }: HttpContext,
    oauthState: string | undefined
  ) {
    try {
      const { state, user } = await oauth.handleCallback()

      if (!oauthState || oauthState !== state) {
        throw new Error('OAuth state does not match this session')
      }

      const { scope } = await user.getTokenInfo()

      // Another account was chosen, or not everything was granted.
      if (user.did !== auth.user?.did || !parseScopes(scope).isSupersetOf(importScopes)) {
        flashSessionValue(session, 'errorMessage', { key: 'oauth2.importScopesMissing' })
      }
    } catch (err) {
      const denied =
        err instanceof OAuthCallbackError &&
        err.params.get('error')?.toLowerCase() === 'access_denied'

      if (!denied) {
        logger.error({ err }, 'oauth2: cannot finish asking for import scopes')
        captureException(err, { tags: { component: 'oauth2' } })
      }

      flashSessionValue(session, 'errorMessage', { key: 'oauth2.importScopesMissing' })
    }

    return response.redirect().toIntendedRoute('dashboard.show')
  }

  /**
   * Get the URL to ask for the scopes of connected services, if the session
   * on the PDS lacks them.
   *
   * Logging in replaces the session on the PDS,
   * with only `loginScopes`;
   * connected services import with that session,
   * so ask for their scopes again,
   * now that it is known who logged in.
   *
   * @param context
   *   Context.
   * @param user
   *   User that logged in.
   * @returns
   *   URL, if needed.
   */
  async #importScopesUrl(
    { i18n, logger, oauth, session }: Pick<HttpContext, 'i18n' | 'logger' | 'oauth' | 'session'>,
    user: AtprotoUser
  ): Promise<string | undefined> {
    if (!(await oauth2Service.hasConnections(user.did))) return

    const { scope } = await user.getTokenInfo()
    const granted = parseScopes(scope)

    if (granted.isSupersetOf(importScopes)) return

    try {
      putSessionValue(session, 'import_scopes_intent', true)
      return await oauth.authorize(user.did, {
        scope: serializeScopes(granted.union(importScopes)),
        state: createState(session),
        ui_locales: i18n.locale,
      })
    } catch (err) {
      logger.error({ err }, 'oauth2: cannot ask for import scopes')
      captureException(err, { tags: { component: 'oauth2' } })
      forgetSessionValue(session, 'import_scopes_intent')
      flashSessionValue(session, 'errorMessage', { key: 'oauth2.importScopesMissing' })
    }
  }

  /**
   * Log in to the portal as someone who has a session on the PDS.
   *
   * @param context
   *   Context.
   * @param user
   *   User, with their session on the PDS.
   * @param source
   *   How they got here.
   * @param termsAcceptedOn
   *   When they accepted the terms, when signing up.
   * @returns
   *   Response.
   */
  async #completeLogin(
    {
      auth,
      i18n,
      logger,
      oauth,
      request,
      response,
      session,
    }: Pick<HttpContext, 'auth' | 'i18n' | 'logger' | 'oauth' | 'request' | 'response' | 'session'>,
    user: AtprotoUser,
    source: 'login' | 'signup',
    termsAcceptedOn?: DateTime | undefined
  ) {
    const { did } = user
    const ip = request.ip()
    const userAgent = request.header('user-agent')

    session.regenerate()
    await auth.use('web').logout()

    const identity = await app.container.make(IdentityService)
    const resolved = await identity.resolveDid(did).catch((error: unknown) => {
      if (error instanceof ActorResolutionError) {
        logger.error(error, 'Failed to resolve DID: %s', did)
        return
      }

      throw error
    })

    const existingAccount = await Account.findBy({ did })

    // If we don't have an existing account and weren't able to resolve, abort:
    if (!existingAccount && !resolved) {
      await oauth.logout(did)

      flashSessionValue(session, 'errorMessage', { key: 'oauth.loginFailed' })

      AuthFlowCompleted.dispatch({
        ip,
        outcome: 'error',
        source,
        userAgent,
      }).catch((err: unknown) => {
        logger.warn({ err }, 'plausible: cannot track auth flow failed')
      })
      return response.redirect().toRoute('auth.login')
    }

    // If we're coming from signup and haven't already logged in, then store
    // that they accepted terms:
    if (termsAcceptedOn && !existingAccount && resolved) {
      await Account.create({
        did,
        handle: resolved.handle,
        lastActiveAt: DateTime.now(),
        termsAcceptedAt: termsAcceptedOn,
      })
    } else if (resolved) {
      await upsert(
        Account,
        ['did'],
        [{ did, handle: resolved.handle, lastActiveAt: DateTime.now() }]
      )
    } else if (existingAccount) {
      await existingAccount.merge({ lastActiveAt: DateTime.now() }).save()
    }

    await auth.use('web').login(user)

    rememberAccount({ request, response }, did)

    AuthFlowCompleted.dispatch({
      ip,
      outcome: 'success',
      source,
      userAgent,
    }).catch((err: unknown) => {
      logger.warn({ err }, 'plausible: cannot track auth flow succeeded')
    })

    const importScopesUrl = await this.#importScopesUrl({ i18n, logger, oauth, session }, user)
    if (importScopesUrl) return response.redirect(importScopesUrl)

    return response.redirect().toIntendedRoute('dashboard.show')
  }

  /**
   * Finish logging in or signing up.
   */
  async #loginCallback(
    { auth, i18n, logger, oauth, request, response, session }: HttpContext,
    oauthState: string | undefined
  ) {
    const termsAccepted = pullSessionValue(session, 'terms_accepted') ?? 'invalid'
    const source = pullSessionValue(session, 'source') ?? 'login'
    const initiatingHandle = pullSessionValue(session, 'handle')
    const ip = request.ip()
    const userAgent = request.header('user-agent')

    // If we're from signup, but don't have a valid termsAccepted date, we want
    // to cancel the flow:
    const termsAcceptedOn = DateTime.fromISO(termsAccepted)
    if (source === 'signup' && !termsAcceptedOn.isValid) {
      captureMessage('Invalid datetime for terms accepted from session cookie', {
        level: 'warning',
        tags: { component: 'oauth', type: 'invalid_signup_date' },
        extra: { source, value: termsAccepted },
      })

      flashSessionValue(session, 'errorMessage', { key: 'oauth.signupError' })
      AuthFlowCompleted.dispatch({
        ip,
        outcome: 'error',
        source,
        userAgent,
      }).catch((err: unknown) => {
        logger.warn({ err }, 'plausible: cannot track auth flow failed')
      })
      return response.redirect().toRoute('account.create')
    }

    try {
      const { state, user } = await oauth.handleCallback()

      if (!oauthState || oauthState !== state) throw new StateMismatchError()

      return await this.#completeLogin(
        { auth, i18n, logger, oauth, request, response, session },
        user,
        source,
        source === 'signup' ? termsAcceptedOn : undefined
      )
    } catch (err) {
      if (err instanceof OAuthCallbackError) {
        // The error parameter indicates either access_denied (user denied the
        // request or it timed out, or server_error where something internally
        // went wrong in the OAuth server)
        const error = err.params.get('error')?.toLowerCase()

        // If the user denied the authorization request, or it timed out, this
        // doesn't need an explicit capture:
        if (error === 'access_denied') {
          flashSessionValue(session, 'errorMessage', {
            key: source === 'signup' ? 'oauth.cancelledSignup' : 'oauth.deniedSignIn',
          })

          AuthFlowCompleted.dispatch({
            ip,
            outcome: 'denied',
            source,
            userAgent,
          }).catch((cause: unknown) => {
            logger.warn({ err: cause }, 'plausible: cannot track auth flow denied')
          })
          return response.redirect().toRoute(source === 'signup' ? 'account.create' : 'auth.login')
        }

        // We do want to capture information about the OAuth server failing:
        if (error === 'server_error') {
          flashSessionValue(session, 'errorMessage', {
            key: source === 'signup' ? 'oauth.signupServerError' : 'oauth.loginFailed',
          })

          captureException(err, {
            tags: { component: 'oauth', type: 'server_error' },
            extra: {
              source,
              errorDescription: err.params.get('error_description'),
              handle: initiatingHandle,
            },
          })

          AuthFlowCompleted.dispatch({
            ip,
            outcome: 'error',
            source,
            userAgent,
          }).catch((cause: unknown) => {
            logger.warn({ err: cause }, 'plausible: cannot track auth flow error')
          })
          return response.redirect().toRoute(source === 'signup' ? 'account.create' : 'auth.login')
        }

        // Capture all other OAuthCallbackErrors, including the `error` parameter if available:
        captureException(err, {
          tags: {
            component: 'oauth',
            type: error && KNOWN_OAUTH_ERRORS.includes(error) ? error : 'unknown_error',
          },
          extra: {
            source,
            errorDescription: err.params.get('error_description'),
            handle: initiatingHandle,
          },
        })
      } else if (err instanceof StateMismatchError) {
        logger.warn({ source }, 'oauth: state does not match this session')
      } else {
        // Handle OAuth failing
        logger.error(err, 'Unknown error completing OAuth callback')

        captureException(err, {
          tags: { component: 'oauth', type: 'unknown' },
          extra: {
            source,
            handle: initiatingHandle,
          },
        })
      }

      flashSessionValue(session, 'errorMessage', {
        key:
          err instanceof StateMismatchError ? 'oauth.otherSession' : 'oauth.unknownCallbackError',
      })

      AuthFlowCompleted.dispatch({
        ip,
        outcome: 'error',
        source,
        userAgent,
      }).catch((cause: unknown) => {
        logger.warn({ err: cause }, 'plausible: cannot track auth flow error')
      })
      return response.redirect().toRoute(source === 'signup' ? 'account.create' : 'auth.login')
    }
  }
}

/**
 * Error for a callback whose state is not the one in this session:
 * signing in was started in another tab or browser.
 */
class StateMismatchError extends Error {
  constructor() {
    super('OAuth state does not match this session')
    this.name = 'StateMismatchError'
  }
}

/**
 * Error early for handles on services we know are not us,
 * pointing people to migrate.
 *
 * @param identifier
 *   Handle or email address (normalized).
 * @param i18n
 *   Translations.
 * @returns
 *   Nothing.
 * @throws
 *   Validation error for handles elsewhere.
 */
function checkElsewhere(identifier: string, i18n: I18n): undefined {
  if (identifier.includes('@') || handleDomains.some((domain) => identifier.endsWith(domain))) {
    return
  }

  // Note that `handleDomains` are already filtered out.
  const elsewhere = WELL_KNOWN_HANDLE_DOMAINS.find((domain) => identifier.endsWith(domain))
  if (!elsewhere) return

  const name = hosts.get(elsewhere.slice(1)) ?? elsewhere.slice(1)
  throw createFieldError(
    'identifier',
    identifier,
    i18n.t('oauth.elsewhereAccount', { handle: identifier, host: name }),
    { migrate: name }
  )
}
