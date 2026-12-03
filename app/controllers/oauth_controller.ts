import type { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import type { I18n } from '@adonisjs/i18n'
import { ActorResolutionError } from '@atcute/identity-resolver'
import { OAuthCallbackError, OAuthResolverError } from '@atproto/oauth-client-node'
import {
  isUriString,
  asAtIdentifierString,
  type AtIdentifierString,
  type UriString,
  isHandleString,
} from '@atproto/lex'
import type { AtprotoUser } from '@thisismissem/adonisjs-atproto-oauth'
import { DateTime } from 'luxon'
import env from '#start/env'
import Account from '#models/account'
import AuthFlowCompleted from '#events/auth_flow_completed'
import AuthFlowStarted from '#events/auth_flow_started'
import AuthLoggedOut from '#events/auth_logged_out'
import activityService from '#services/activity_service'
import { type FavoriteIntent, FavoriteService } from '#services/favorite_service'
import IdentityService from '#services/identity_service'
import jetstreamService from '#services/jetstream_service'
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
const allowExternalLogins = env.get('ALLOW_EXTERNAL_LOGINS', false)
const handleDomains = getHandleDomains()
const handleDomain = handleDomains.at(0)

/**
 * Time allowed to resolve an identity (handle > DID > PDS > authorization
 * server); takes several network requests, especially for custom handles.
 */
const resolveIdentityTimeout = env.get('ATPROTO_RESOLVE_TIMEOUT', 5000)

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

function isIdentifier(input: string): input is AtIdentifierString {
  try {
    asAtIdentifierString(input)
    return true
  } catch (error) {
    return false
  }
}

export default class OAuthController {
  async login({ i18n, inertia, logger, oauth, session, request }: HttpContext) {
    const data = await request.validateUsing(loginRequestValidator, {
      meta: {
        handleDomain,
      },
      messagesProvider: {
        getMessage(defaultMessage, rule, field, meta) {
          if (rule === 'at-handle' || rule === 'at-handle-username') {
            return i18n.t('validator.shared.messages.at-handle', {
              domain: handleDomain ?? '.bsky.social',
            })
          }

          return i18n.createMessagesProvider().getMessage(defaultMessage, rule, field, meta)
        },
      },
    })

    const input = normalizeInput(data.input)
    const result = checkAuthInput(input, i18n)
    let resolvedValue: AtIdentifierString | UriString

    if (result.type === 'unresolved') {
      const resolved = await oauth
        .resolveIdentity(result.value, AbortSignal.timeout(resolveIdentityTimeout))
        .catch((err: unknown): undefined => {
          logger.error(err, 'Failed to resolveIdentity for handle: %s', result.value)
        })

      if (!resolved) {
        throw createFieldError(
          'input',
          result.value,
          i18n.t('oauth.accountNotFound', { handle: result.value })
        )
      }

      if (resolved.authorizationServer.toString() !== oauthServerUrl) {
        const host = resolved.authorizationServer.toString()
        const name = hostName(host) ?? new URL(host).hostname
        throw createFieldError(
          'input',
          result.value,
          i18n.t('oauth.elsewhereAccount', { handle: result.value, host: name }),
          { migrate: name }
        )
      }

      resolvedValue = resolved.did
    } else {
      resolvedValue = result.value
    }

    // Drop stale flows.
    forgetSessionValue(session, 'favorite_intent')
    forgetSessionValue(session, 'import_scopes_intent')
    forgetSessionValue(session, 'oauth2_intent')
    putSessionValue(session, 'source', 'login')
    putSessionValue(session, 'handle', input)

    try {
      const authorizationUrl = await oauth.authorize(resolvedValue, {
        scope: loginScopes.join(' '),
        state: createState(session),
        ui_locales: i18n.locale,
      })

      AuthFlowStarted.dispatch({
        ip: request.ip(),
        source: 'login',
        userAgent: request.header('user-agent'),
      }).catch((err: unknown) => {
        logger.warn({ err }, 'plausible: cannot track auth flow login started')
      })

      inertia.location(authorizationUrl)
    } catch (err) {
      // We expect this error, which is when the handle doesn't exist:
      if (err instanceof OAuthResolverError) {
        logger.error(err, 'Failed to resolve handle')
        throw createFieldError('input', input, i18n.t('oauth.accountNotFound', { handle: input }))
      }

      captureException(err, {
        tags: { component: 'oauth' },
        extra: { source: 'login', input },
      })

      logger.error(err, 'Error starting AT Protocol OAuth flow')
      throw createFieldError('input', input, i18n.t('oauth.unknownError'))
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

  async logout({ auth, oauth, session, request, response, logger }: HttpContext) {
    const { did } = auth.getUserOrFail()
    const connected = await oauth2Service.hasConnections(did)

    // If connected services import with the session, keep the oauth session.
    if (!connected) {
      await oauth.logout(did)
    }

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
      const { did } = user

      if (!oauthState || oauthState !== state) throw new StateMismatchError()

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
      if (source === 'signup' && !existingAccount && resolved) {
        await Account.create({
          did,
          handle: resolved.handle,
          lastActiveAt: DateTime.now(),
          termsAcceptedAt: termsAcceptedOn,
        })
        activityService.dispatchBackfill(did, ip, userAgent)
      } else if (resolved) {
        await upsert(
          Account,
          ['did'],
          [{ did, handle: resolved.handle, lastActiveAt: DateTime.now() }]
        )
        const account = await Account.findOrFail(did)
        if (!account.lastActivitySyncAt) {
          activityService.dispatchBackfill(did, ip, userAgent)
        }
      } else if (existingAccount) {
        await existingAccount.merge({ lastActiveAt: DateTime.now() }).save()
      } else {
        await Account.create({ did, lastActiveAt: DateTime.now() })
      }

      // Every account must be watched (this is a no-op if already watched):
      jetstreamService.addDid(did)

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
 * Something valid that does not have to be resolved.
 *
 * Such as when external logins are allowed (example: `"did:plc:1234..."`,
 * `"alice.bsky.social"`),
 * or a handle that uses our handle domain (`alice.eurosky.social`).
 */
interface AllowedIdInput {
  type: 'allowed-id'
  value: AtIdentifierString
}

/**
 * OAuth server (example: `https://eurosky.social`).
 */
interface ServiceUrlInput {
  type: 'service-url'
  value: UriString
}

/**
 * Something that looks valid but has to be resolved
 * (example: `alice.example.com`, `did:plc:z72i7hdynmk6r22z27h6tvur`).
 */
interface UnresolvedInput {
  type: 'unresolved'
  value: AtIdentifierString
}

/**
 * Checks the type of input (URI, handle, or DID);
 * classifies as allowed ID (does not need to be resolved), a service URL, or
 * an unresolved value.
 *
 * > **Note**: input value is *not* touched, only classified in types.
 *
 * @param value
 *   Normalized input.
 * @returns
 *   Classified input.
 * @throws
 *   When known invalid input is used.
 */
function checkAuthInput(
  value: string,
  i18n: I18n
): AllowedIdInput | ServiceUrlInput | UnresolvedInput {
  // OAuth server (example: `https://eurosky.social`) but not a DID.
  if (isUriString(value) && !isIdentifier(value)) {
    // Reject early if external logins are not allowed (example:
    // `https://bsky.social`).
    if (
      allowExternalLogins !== true &&
      // We need to remove any trailing slashes to normalize:
      value.toLowerCase().replace(/\/$/, '') !== oauthServerUrl.toLowerCase().replace(/\/$/, '')
    ) {
      throw createFieldError('input', value, i18n.t('oauth.unsupportedAccount'))
    }

    return { type: 'service-url', value }
  }

  // Error early for non-did and non-handle.
  if (!isIdentifier(value)) {
    throw createFieldError('input', value, i18n.t('oauth.invalidAccount'))
  }

  // Externals allowed, so any identifier goes (example: `"did:plc:1234..."`, `"alice.bsky.social"`).
  if (allowExternalLogins === true) {
    return { type: 'allowed-id', value }
  }

  // Handle configured, we can check it early (example: `alice.eurosky.social`).
  if (handleDomain && isHandleString(value)) {
    // We know these are not us.
    // Note that `handleDomains` are already filtered out.
    const elsewhere = WELL_KNOWN_HANDLE_DOMAINS.find((serviceDomain) =>
      value.endsWith(serviceDomain)
    )

    if (elsewhere) {
      const name = hosts.get(elsewhere.slice(1)) ?? elsewhere.slice(1)
      throw createFieldError(
        'input',
        value,
        i18n.t('oauth.elsewhereAccount', { handle: value, host: name }),
        { migrate: name }
      )
    }

    if (handleDomains.some((domain) => value.endsWith(domain))) {
      return { type: 'allowed-id', value }
    }

    // Another handle, like `example.com`.
  }

  // A DID, or a handle on a domain we don't recognize: only the network can
  // tell us its authorization server.
  return { type: 'unresolved', value }
}

/**
 * Normalizes input values.
 *
 * @param input
 *   Input value to normalize.
 * @returns
 *   Normalized value.
 */
function normalizeInput(input: string): string {
  let result = input

  // Convert a bare username into a full handle.
  // `alice` > `alice.eurosky.social`.
  if (handleDomain && !isIdentifier(result) && !isUriString(result)) {
    result += handleDomain
  }

  // Handles are case-insensitive but canonically lowercase;
  // unlike DIDs and URIs.
  // `Alice.Eurosky.Social` > `alice.eurosky.social`.
  if (isHandleString(result)) {
    result = result.toLowerCase()
  }

  // Common typo.
  // `alice.bluesky.social` > `alice.bsky.social`.
  if (result.endsWith('.bluesky.social')) {
    result = result.replace('.bluesky.social', '.bsky.social')
  }

  return result
}
