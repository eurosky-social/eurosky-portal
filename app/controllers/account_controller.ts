import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import TermsAccepted from '#events/terms_accepted'
import WelcomeDismissed from '#events/welcome_dismissed'
import * as lexicon from '#lexicons/index'
import Account from '#models/account'
import legalService from '#services/legal_service'
import oauth2Service from '#services/oauth2_service'
import env from '#start/env'
import LegalDocumentsTransformer from '#transformers/legal_documents_transformer'
import { connectionValidator } from '#validators/connections'
import { termsRequestValidator } from '#validators/legal'
import { upsert } from '#utils/database'

export default class RegistrationController {
  async create({ inertia }: HttpContext) {
    const documents = await legalService.getDocuments()

    return inertia.render('create-account', {
      legalDocuments: inertia.always(LegalDocumentsTransformer.transform(documents)),
      migrationUrl: env.get('MIGRATION_SERVICE'),
    })
  }

  async onboarding({ auth, inertia }: HttpContext) {
    const account = await auth.getUserOrFail().getAccount()
    const documents = await legalService.getDocuments()

    return inertia.render('onboarding', {
      termsUpdated:
        !!account.termsAcceptedAt && account.termsAcceptedAt < documents.terms.effectiveAt,
      privacyUpdated:
        !!account.termsAcceptedAt && account.termsAcceptedAt < documents.privacy.effectiveAt,
      legalDocuments: inertia.always(LegalDocumentsTransformer.transform(documents)),
    })
  }

  async storeAcceptance({ auth, logger, request, response }: HttpContext) {
    const user = auth.getUserOrFail()
    const account = await user.getAccount()
    const reacceptance = !!account.termsAcceptedAt

    await request.validateUsing(termsRequestValidator)

    await upsert(Account, ['did'], [{ did: user.did, termsAcceptedAt: DateTime.now() }])

    TermsAccepted.dispatch({
      ip: request.ip(),
      reacceptance,
      userAgent: request.header('user-agent'),
    }).catch((err: unknown) => {
      logger.warn({ err }, 'plausible: cannot track terms accepted')
    })

    return response.redirect().toIntendedRoute('dashboard.show')
  }

  async show({ auth, inertia, logger }: HttpContext) {
    const user = auth.getUserOrFail()
    const result = await user.client
      .xrpc(lexicon.com.atproto.server.getSession, { signal: AbortSignal.timeout(5000) })
      .catch((err: unknown): undefined => {
        logger.warn({ err }, 'account: cannot get session')
      })

    const body = result?.body

    const allowed = oauth2Service.isAllowed(user.did)
    const client = allowed ? oauth2Service.getClient() : undefined
    const connections = allowed ? await oauth2Service.listConnections(user.did) : undefined

    return inertia.render('account/show', {
      connect:
        client?.connectUrl && connections && !connections.some((d) => d.clientId === client.id)
          ? { name: client.name, url: client.connectUrl }
          : undefined,
      connections,
      email: body?.email,
      emailStatus: body?.emailAuthFactor
        ? 'twoFactor'
        : body?.emailConfirmed
          ? 'confirmed'
          : 'unconfirmed',
    })
  }

  /**
   * Disconnect a service (see `Oauth2Controller`);
   * it then gets `session_invalidated`, which stops its transfers.
   */
  async disconnect({ auth, request, response }: HttpContext) {
    const { did } = auth.getUserOrFail()
    if (!oauth2Service.isAllowed(did)) return response.notFound()

    const { params } = await request.validateUsing(connectionValidator)
    await oauth2Service.disconnect(did, params.clientId)
    return response.redirect().toRoute('account.show')
  }

  async dismissWelcome({ auth, logger, request, response }: HttpContext) {
    const account = await auth.getUserOrFail().getAccount()
    await account
      .merge({
        welcomeDismissed: true,
      })
      .save()

    WelcomeDismissed.dispatch({
      ip: request.ip(),
      userAgent: request.header('user-agent'),
    }).catch((err: unknown) => {
      logger.warn({ err }, 'plausible: cannot track welcome dismissed')
    })

    return response.ok({ success: true })
  }
}
