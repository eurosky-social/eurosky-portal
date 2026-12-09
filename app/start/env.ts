/*
|--------------------------------------------------------------------------
| Environment variables service
|--------------------------------------------------------------------------
|
| The `Env.create` method creates an instance of the Env service. The
| service validates the environment variables and also cast values
| to JavaScript data types.
|
*/

import { Env } from '@adonisjs/core/env'
import { commaSeparated, oauthPrivateKey } from '#utils/env'

const validateDomain = Env.schema.string({ format: 'url', protocol: false, tld: true })
const validateUrl = Env.schema.string({ format: 'url', protocol: true, tld: false })

export default await Env.create(new URL('../../', import.meta.url), {
  // Node
  NODE_ENV: Env.schema.enum(['development', 'production', 'test'] as const),
  PORT: Env.schema.number(),
  HOST: Env.schema.string({ format: 'host' }),
  LOG_LEVEL: Env.schema.string(),

  // Vite
  VITE_ALIAS_HOSTS: Env.schema.string.optional(),

  // App
  APP_KEY: Env.schema.secret(),
  APP_URL: Env.schema.string({ format: 'url', tld: false }),
  APP_ENV: Env.schema.enum(['development', 'staging', 'production'] as const),

  // Session
  SESSION_DRIVER: Env.schema.enum(['cookie', 'memory', 'database'] as const),

  // Database
  DATABASE_PATH: Env.schema.string.optional(),
  DATABASE_AUTOMIGRATE: Env.schema.boolean.optional(),

  // AT Protocol OAuth:
  // Comma-separated list of domains, the first one is the default:
  ATPROTO_HANDLE_DOMAIN: commaSeparated(validateDomain),
  // Milliseconds to resolve an identity (handle > DID > PDS > authorization server):
  ATPROTO_RESOLVE_TIMEOUT: Env.schema.number.optional(),
  // Public URL of the PDS this portal is colocated with (same host).
  OAUTH_SERVICE: Env.schema.string({ format: 'url', tld: true, protocol: true }),
  // URL to reach that PDS directly, such as `http://localhost:2583`
  // (default: `OAUTH_SERVICE`).
  PDS_INTERNAL_URL: Env.schema.string.optional({ format: 'url', tld: false, protocol: true }),
  MIGRATION_SERVICE: Env.schema.string.optional({ format: 'url', tld: true, protocol: true }),
  ATPROTO_OAUTH_JWT_PRIVATE_KEY: oauthPrivateKey,

  OAUTH2_ALLOWED_DIDS: commaSeparated(),
  OAUTH2_CLIENT_CONNECT_URL: Env.schema.string.optional({
    format: 'url',
    protocol: true,
    tld: false,
  }),
  OAUTH2_CLIENT_ID: Env.schema.string.optional(),
  OAUTH2_CLIENT_NAME: Env.schema.string.optional(),
  OAUTH2_CLIENT_REDIRECT_URIS: commaSeparated(validateUrl),
  OAUTH2_CLIENT_SECRET: Env.schema.secret.optional(),

  // AppView (default: `https://api.eurosky.network`).
  APPVIEW_URL: Env.schema.string.optional({ format: 'url', protocol: true, tld: false }),

  // OpenTelemetry for observability
  OTEL_ENABLED: Env.schema.boolean.optional(),

  // Plausible for analytics
  PLAUSIBLE_ENABLED: Env.schema.boolean.optional(),

  // Cache: `memoryOnly` for tests, or a database normally (default: `default`).
  CACHE_STORE: Env.schema.enum.optional(['default', 'memoryOnly'] as const),
})
