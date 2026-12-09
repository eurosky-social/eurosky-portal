import { randomBytes } from 'node:crypto'
import { request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import type { HttpContext } from '@adonisjs/core/http'
import type { DidString } from '@atproto/lex'
import { pdsInternalUrl, pdsPublicUrl } from '#utils/pds'

/**
 * Path of the API of the pages of the PDS (`@atproto/oauth-provider`).
 */
const apiPath = '/@atproto/oauth-provider/~api'

/**
 * Cookies of the session of a browser on the PDS (its device session);
 * `:hash` ones exist when the PDS signs its cookies.
 */
const deviceCookie = /^(?:dev-id|ses-id)(?::hash)?$/

/**
 * Parameters of a redirect from the PDS back to a client.
 */
const redirectParams = ['code', 'error', 'error_description', 'iss', 'state']

/**
 * Error from the API of the PDS (`{ error, error_description }`).
 */
export class PdsApiError extends Error {
  /**
   * Error code, such as `invalid_request` or
   * `second_authentication_factor_required`.
   */
  error: string

  /**
   * Hint, such as the obfuscated email address a code was sent to.
   */
  hint: string | undefined

  /**
   * HTTP status.
   */
  status: number

  /**
   * @param status
   *   HTTP status.
   * @param body
   *   Body.
   */
  constructor(status: number, body: Record<string, unknown>) {
    const error = typeof body.error === 'string' ? body.error : 'unknown_error'
    const description =
      typeof body.error_description === 'string' ? body.error_description : undefined
    super(`PDS API error \`${error}\` (${status})` + (description ? `: ${description}` : ''))
    this.name = 'PdsApiError'
    this.error = error
    this.hint = typeof body.hint === 'string' ? body.hint : undefined
    this.status = status
  }
}

/**
 * Configuration for {@linkcode PdsBrowser.signIn}.
 */
export interface SignInInput {
  /**
   * Email code, when the PDS asked for one.
   */
  emailOtp?: string | undefined

  /**
   * Handle or email address.
   */
  identifier: string

  /**
   * Locale of emails the PDS sends.
   */
  locale: string

  /**
   * Password.
   */
  password: string
}

/**
 * Response of the PDS.
 */
interface PdsResponse {
  body: string
  headers: Record<string, Array<string> | string | undefined>
  status: number
}

/**
 * A browser on the colocated PDS, as the portal acts for it.
 *
 * The portal is served on the same host as the PDS,
 * so the session of a browser on the PDS (its device session: `dev-id` and
 * `ses-id` cookies) is visible to the portal too.
 * The portal passes those cookies to the PDS,
 * calls the API that the pages of the PDS use,
 * and relays the cookies the PDS sets back to the browser
 * (see {@linkcode PdsBrowser.relay}).
 * Signing in to the portal thereby signs the browser in to the PDS,
 * so apps that sign in with the PDS find the account there.
 */
export class PdsBrowser {
  /**
   * Device cookies, by name.
   */
  #cookies: Map<string, string>

  /**
   * Token of the CSRF protection of the API of the PDS
   * (cookie and header must match).
   */
  #csrf = randomBytes(12).toString('hex')

  /**
   * IP of the browser.
   */
  #ip: string

  /**
   * Device cookies the PDS set, as `set-cookie` values, by name.
   */
  #setCookies = new Map<string, string>()

  /**
   * User agent of the browser.
   */
  #userAgent: string | undefined

  /**
   * @param options
   *   Configuration.
   * @param options.cookie
   *   `cookie` header of the browser.
   * @param options.ip
   *   IP of the browser.
   * @param options.userAgent
   *   User agent of the browser.
   */
  constructor(options: { cookie: string | undefined; ip: string; userAgent: string | undefined }) {
    this.#cookies = new Map(parseCookies(options.cookie ?? '').filter(([name]) => isDevice(name)))
    this.#ip = options.ip
    this.#userAgent = options.userAgent
  }

  /**
   * Make a browser from a request to the portal.
   *
   * @param context
   *   Context.
   * @returns
   *   Browser.
   */
  static from({ request }: Pick<HttpContext, 'request'>): PdsBrowser {
    return new PdsBrowser({
      cookie: request.header('cookie'),
      ip: request.ip(),
      userAgent: request.header('user-agent'),
    })
  }

  /**
   * Whether the browser has a session on the PDS.
   */
  get hasSession(): boolean {
    return this.#cookies.has('dev-id') && this.#cookies.has('ses-id')
  }

  /**
   * Finish an authorization request of the portal on the PDS for an account
   * signed in on this browser:
   * open the authorization page and agree, as the person would.
   *
   * The person typed their password into the portal itself,
   * so agreeing to what the portal asks for is theirs.
   *
   * @param authorizeUrl
   *   URL of the authorization page, from the OAuth client.
   * @param did
   *   DID of the account.
   * @returns
   *   Promise that resolves to the parameters the PDS sends back to the portal
   *   (`code`, `iss`, `state`, or `error`).
   */
  async authorize(authorizeUrl: string, did: DidString): Promise<URLSearchParams> {
    const page = new URL(authorizeUrl)
    const opened = await this.#request(page, {
      headers: {
        'accept': 'text/html',
        'sec-fetch-dest': 'document',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-site': 'same-origin',
      },
      method: 'GET',
    })

    // Already agreed before: the PDS redirects back right away.
    const location = header(opened.headers, 'location')
    if (opened.status >= 300 && opened.status < 400 && location) {
      return pickRedirectParams(new URL(location, page))
    }

    if (opened.status >= 400) {
      throw new PdsApiError(opened.status, parseJson(opened.body))
    }

    const { url } = await this.#api(page, '/consent', { did })
    if (typeof url !== 'string') throw new Error('Expected a redirect URL from the PDS')
    return pickRedirectParams(new URL(url, pdsPublicUrl()))
  }

  /**
   * Relay cookies the PDS set to the browser.
   *
   * @param response
   *   Response of the portal.
   * @returns
   *   Nothing.
   */
  relay(response: HttpContext['response']): undefined {
    for (const value of this.#setCookies.values()) response.append('set-cookie', value)
  }

  /**
   * Sign in to an account on this browser.
   *
   * @param input
   *   Credentials.
   * @returns
   *   Promise that resolves to the DID of the account.
   * @throws
   *   {@linkcode PdsApiError} when the PDS refuses,
   *   such as `second_authentication_factor_required` when an email code is
   *   needed, or `invalid_request` for wrong credentials.
   */
  async signIn(input: SignInInput): Promise<DidString> {
    const { account } = await this.#api(this.#accountPage(), '/sign-in', {
      emailOtp: input.emailOtp,
      identifier: input.identifier,
      locale: input.locale,
      password: input.password,
      remember: true,
    })
    const did =
      typeof account === 'object' && account !== null && 'did' in account ? account.did : undefined

    if (typeof did !== 'string' || !did.startsWith('did:')) {
      throw new Error('Expected an account from the PDS')
    }

    return did as DidString
  }

  /**
   * Sign an account out of this browser;
   * does nothing without a session.
   *
   * @param did
   *   DID of the account.
   * @returns
   *   Promise that resolves when done.
   */
  async signOut(did: DidString): Promise<undefined> {
    if (!this.hasSession) return
    await this.#api(this.#accountPage(), '/sign-out', { did })
  }

  /**
   * Page of the PDS the API is called from.
   */
  #accountPage(): URL {
    return new URL('/account', pdsPublicUrl())
  }

  /**
   * Call the API of the PDS from a page of the PDS, as its pages do.
   *
   * @param page
   *   Page (public URL).
   * @param endpoint
   *   Endpoint, such as `/sign-in`.
   * @param body
   *   Body.
   * @returns
   *   Promise that resolves to the JSON response.
   * @throws
   *   {@linkcode PdsApiError} when the PDS refuses.
   */
  async #api(page: URL, endpoint: string, body: object): Promise<Record<string, unknown>> {
    const response = await this.#request(new URL(apiPath + endpoint, pdsPublicUrl()), {
      body: JSON.stringify(body),
      headers: {
        'content-type': 'application/json',
        'origin': page.origin,
        'referer': page.href,
        'sec-fetch-mode': 'same-origin',
        'sec-fetch-site': 'same-origin',
        'x-csrf-token': this.#csrf,
      },
      method: 'POST',
    })
    const json = parseJson(response.body)
    if (response.status >= 400) throw new PdsApiError(response.status, json)
    return json
  }

  /**
   * Send a request to the PDS, directly (at `PDS_INTERNAL_URL`),
   * with the cookies of this browser.
   *
   * `node:http` instead of `fetch`, which sets `sec-fetch-*` headers itself.
   *
   * @param url
   *   Public URL on the PDS.
   * @param options
   *   Method, headers, and body.
   * @returns
   *   Promise that resolves to the response.
   */
  #request(
    url: URL,
    options: { body?: string; headers: Record<string, string>; method: 'GET' | 'POST' }
  ): Promise<PdsResponse> {
    const target = new URL(url.pathname + url.search, pdsInternalUrl())
    const cookie = [...this.#cookies, ['csrf-token', this.#csrf]]
      .map(([name, value]) => name + '=' + value)
      .join('; ')
    const headers: Record<string, string> = {
      ...options.headers,
      'cookie': cookie,
      // The PDS is behind the same proxy as the portal.
      'host': url.host,
      'x-forwarded-for': this.#ip,
      'x-forwarded-proto': url.protocol.slice(0, -1),
    }
    if (this.#userAgent) headers['user-agent'] = this.#userAgent

    const { promise, reject, resolve } = Promise.withResolvers<PdsResponse>()
    const send = target.protocol === 'https:' ? httpsRequest : httpRequest
    const outgoing = send(
      target,
      { headers, method: options.method, signal: AbortSignal.timeout(10_000) },
      (response) => {
        for (const value of toArray(response.headers['set-cookie'])) {
          const [name, cookieValue] = parseSetCookie(value)
          if (!name || !isDevice(name)) continue
          this.#setCookies.set(name, value)
          if (cookieValue) this.#cookies.set(name, cookieValue)
          else this.#cookies.delete(name)
        }

        let body = ''
        response.setEncoding('utf8')
        response.on('data', (chunk: string) => {
          body += chunk
        })
        response.on('end', () => {
          resolve({ body, headers: response.headers, status: response.statusCode ?? 500 })
        })
        response.on('error', reject)
      }
    )

    outgoing.on('error', reject)
    outgoing.end(options.body)
    return promise
  }
}

/**
 * @param name
 *   Cookie name.
 * @returns
 *   Whether it is a device cookie of the PDS.
 */
function isDevice(name: string): boolean {
  return deviceCookie.test(name)
}

/**
 * @param headers
 *   Headers.
 * @param name
 *   Name.
 * @returns
 *   First value, if any.
 */
function header(headers: PdsResponse['headers'], name: string): string | undefined {
  return toArray(headers[name]).at(0)
}

/**
 * @param value
 *   Cookie header.
 * @returns
 *   Name/value pairs.
 */
function parseCookies(value: string): Array<[string, string]> {
  return value.split(';').flatMap((pair): Array<[string, string]> => {
    const index = pair.indexOf('=')
    if (index === -1) return []
    return [[pair.slice(0, index).trim(), pair.slice(index + 1).trim()]]
  })
}

/**
 * @param text
 *   JSON.
 * @returns
 *   Object, empty if not JSON or not an object.
 */
function parseJson(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text)
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

/**
 * @param value
 *   `set-cookie` value.
 * @returns
 *   Name and value.
 */
function parseSetCookie(value: string): [string, string] {
  const [pair = ''] = value.split(';')
  const index = pair.indexOf('=')
  if (index === -1) return ['', '']
  return [pair.slice(0, index).trim(), pair.slice(index + 1).trim()]
}

/**
 * Get the parameters of a redirect back to the portal,
 * in the query or fragment.
 *
 * @param url
 *   URL.
 * @returns
 *   Parameters.
 */
function pickRedirectParams(url: URL): URLSearchParams {
  const source = url.searchParams.has('iss')
    ? url.searchParams
    : new URLSearchParams(url.hash.slice(1))
  const result = new URLSearchParams()
  for (const name of redirectParams) {
    const value = source.get(name)
    if (value !== null) result.set(name, value)
  }

  return result
}

/**
 * @param value
 *   Value.
 * @returns
 *   List.
 */
function toArray(value: Array<string> | string | undefined): Array<string> {
  return value === undefined ? [] : Array.isArray(value) ? value : [value]
}
