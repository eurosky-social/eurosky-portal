# Eurosky Portal

The Eurosky Portal is the web front door to a Eurosky account. It is where people sign up, sign in, accept the terms of service, see their recent activity across AT Protocol apps, browse the files apps have stored for them, and discover apps they can use with their Eurosky identity.

The Portal is one of three components that together make up the **Eurosky Identity Service**:

| Component                                                    | What it does                                                                                                                            | Where it runs       |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| **[Eurosky PDS](https://github.com/eurosky-social/atproto)** | The AT Protocol Personal Data Server. Hosts accounts and their data repositories, and acts as the OAuth authorization server.           | `eurosky.social`    |
| **Eurosky Portal** (this repo)                               | Account dashboard and onboarding, served on the same host as the PDS. Signs people in to the PDS; stores no passwords or user content.  | `eurosky.social`    |
| **[EU-HAUL](https://github.com/eurosky-social/eu-haul)**     | Migration tool that moves an existing AT Protocol account (for example from Bluesky) to the Eurosky PDS, keeping the same DID and data. | `move.eurosky.tech` |

- [Architecture overview](#architecture-overview)
- [Quickstart (local development)](#quickstart-local-development)
- [Running with Docker](#running-with-docker)
- [Configuration](#configuration)
- [Contributing](#contributing)
- [Security](#security)
- [License and branding](#license-and-branding)

## Architecture overview

```mermaid
flowchart LR
    user([Person in a browser])

    subgraph identity[Eurosky Identity Service]
        portal[Eurosky Portal<br/>eurosky.social]
        pds[(Eurosky PDS<br/>eurosky.social<br/>accounts, repos, OAuth)]
        haul[EU-HAUL<br/>move.eurosky.tech]
    end

    oldpds[(Previous PDS<br/>e.g. bsky.social)]
    plc[(PLC directory)]
    ext[Public services<br/>Eurosky AppView, atstore]

    user -->|sign up / sign in| portal
    portal -->|sign in, OAuth, read repos: same host| pds
    portal -->|"Already have an account?" link| haul
    haul -->|export repo + blobs| oldpds
    haul -->|create account, import, activate| pds
    haul -->|update DID to point at new PDS| plc
    portal -->|resolve DIDs| plc
    portal -->|read records, app listings| ext
```

### How it fits together

**1. New accounts: Portal → PDS.** When someone chooses "Create account", the Portal starts an AT Protocol OAuth flow against the configured PDS (`OAUTH_SERVICE`) using the PDS's registration endpoint. The account itself, including the password and handle, is created on the PDS's own sign-up page, which also signs the browser in to the PDS. The Portal does not see that password. Once the person is redirected back, the Portal records the account's DID, handle and the time the terms were accepted in its own small database.

**2. Existing AT Protocol accounts: Portal → EU-HAUL → PDS.** People who already have an account elsewhere (typically on Bluesky) should not create a second identity. The sign-up and sign-in pages link to EU-HAUL (`MIGRATION_SERVICE`). EU-HAUL creates a deactivated account on the Eurosky PDS, copies the repository, media and preferences from the old PDS, updates the PLC directory so the DID points at the Eurosky PDS, and then activates the new account. After migration the person signs in to the Portal like any other Eurosky user, with the same DID, handle and followers they had before. EU-HAUL is a separate Rails application in its own repository; the Portal only links to it.

**3. Signing in: Portal ↔ PDS, one host.** The Portal is served on the same host as the PDS (a reverse proxy sends `/xrpc/*`, `/oauth/*`, `/@atproto/*`, `/account*` and `/.well-known/*` to the PDS, everything else to the Portal; see [`service/caddyfile`](service/caddyfile)), so both see the same cookies. People sign in on the Portal's own form with their handle or email address and password (and the email code, when the PDS asks for one). The Portal passes these, with the browser's PDS cookies, to the sign-in API of the PDS's pages ([`app/services/pds_browser.ts`](app/services/pds_browser.ts)) and relays the cookies the PDS sets back to the browser: the browser is now signed in to the PDS too, so other apps that sign in with the PDS find the account there. The Portal then gets its own session through AT Protocol OAuth (with granular scopes, using [`@thisismissem/adonisjs-atproto-oauth`](https://github.com/thisismissem/adonisjs-atproto-oauth)), agreeing on the person's behalf on the PDS without a redirect. The Portal does not store passwords; OAuth session tokens are stored server-side in its database, and the browser only holds an encrypted session cookie. Logging out also signs the browser out of the PDS. Extra scopes (for example writing an app "favorite" record) are requested step by step on the PDS's consent page when a feature needs them. Only accounts on the colocated PDS can sign in.

**4. Showing activity: PDS → Portal.** The Portal shows a person's recent posts, likes, follows and long-form documents. It reads them live from the colocated PDS (at `PDS_INTERNAL_URL`) on each page view: every supported collection is listed newest first and merged by date. Nothing is cached or mirrored, and there is no firehose subscription.

**5. Showing files: PDS → Portal.** The files page lists the files (blobs, such as images and videos) that apps have uploaded to a person's repository, live from the colocated PDS: a page of blobs at a time, with the type and size of each. Previews and downloads are loaded by the browser, from the Bluesky CDN or straight from the PDS.

**6. App discovery.** The apps directory is a curated list in [`app/shared/apps.ts`](app/shared/apps.ts). Names, icons and descriptions are fetched from [atstore](https://atstore.fyi), and favorites are written as `fyi.atstore.listing.favorite` records into the person's own repository on their PDS.

### Inside the Portal

The Portal is a single [AdonisJS](https://adonisjs.com) application with a React front end rendered through [Inertia](https://inertiajs.com) (server-side rendering included). It runs as one process and one container:

- **HTTP server**: routes in [`app/start/routes.ts`](app/start/routes.ts), controllers in [`app/controllers`](app/controllers).
- **Database**: SQLite (via Lucid and `better-sqlite3`) for accounts, OAuth states and sessions, connected services, and the cache store. Migrations live in [`app/database/migrations`](app/database/migrations).
- **No background work**: repos are read from the colocated PDS when pages are viewed.
- **Front end**: pages and components in [`inertia/`](inertia), built with Vite and Tailwind CSS.
- **Lexicons**: AT Protocol schemas the Portal uses are pinned in [`lexicons.json`](lexicons.json) and compiled into typed clients in [`app/lexicons`](app/lexicons).
- **Observability** (optional): OpenTelemetry tracing and Plausible analytics, both off by default.

See [CONTRIBUTING.md](CONTRIBUTING.md#project-layout) for a fuller map of the codebase.

## Quickstart (local development)

You need Node.js 26 (see [`.node-version`](.node-version)) and pnpm (any recent version).

```sh
git clone https://github.com/eurosky-social/eurosky-portal.git
cd eurosky-portal
npm install --global pnpm
pnpm install
cp .env.example .env
node ace generate:key   # writes APP_KEY into .env
pnpm db:migrate
pnpm dev
```

Then open <http://127.0.0.1:4075>. The development config signs in against a test PDS, with an account on that PDS. Signing in works against a PDS on another host too, but the browser is then only signed in to the PDS when both run on the same host (such as `localhost`). [CONTRIBUTING.md](CONTRIBUTING.md) covers the full development workflow, checks and how to submit changes.

## Running with Docker

Build an image:

```sh
docker build -f Dockerfile -t ghcr.io/eurosky-social/eurosky-portal:dev .
```

Run it:

```sh
cp .env.docker.example .env.docker.local
docker run -p 4075:4075 --rm --env-file .env.docker.local ghcr.io/eurosky-social/eurosky-portal:dev
```

Pre-built images are published to `ghcr.io/eurosky-social/eurosky-portal` (`dev` tracks `main`; version tags and `latest` are published on release). An example production setup with Caddy and automatic updates is in [`service/`](service).

## Configuration

Configuration is read from environment variables and validated at start-up in [`app/start/env.ts`](app/start/env.ts).

| Variable                        | Required | Description                                                                                                                                                          |
| ------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `APP_KEY`                       | yes      | Secret used to encrypt cookies and sessions. Generate with `node ace generate:key` or `openssl rand -hex 32`.                                                        |
| `APP_URL`                       | yes      | Public URL of the Portal. Must match the URL in the browser for OAuth to work. In production, the same host as `OAUTH_SERVICE`.                                      |
| `APP_ENV`                       | yes      | `development`, `staging` or `production`.                                                                                                                            |
| `NODE_ENV`                      | yes      | `development`, `production` or `test`.                                                                                                                               |
| `LOG_LEVEL`                     | yes      | Log level, such as `info` or `debug`.                                                                                                                                |
| `HOST`, `PORT`                  | yes      | Address the server listens on (`.env.example` uses `127.0.0.1` and `4075`).                                                                                          |
| `OAUTH_SERVICE`                 | yes      | URL of the PDS / OAuth authorization server accounts are created on and signed in to.                                                                                |
| `PDS_INTERNAL_URL`              | no       | URL to reach that PDS directly, such as `http://localhost:2583` (default `OAUTH_SERVICE`). Use pds-gatekeeper's address if it fronts the PDS, so its checks apply.   |
| `MIGRATION_SERVICE`             | no       | URL of an EU-HAUL instance. When set, sign-up and sign-in pages offer migration for existing accounts.                                                               |
| `APPVIEW_URL`                   | no       | AppView for posts and profiles (default `https://api.eurosky.network`).                                                                                              |
| `ATPROTO_HANDLE_DOMAIN`         | no       | Handle domain(s) of accounts on the PDS, comma-separated (for example `eurosky.social`). The first completes bare usernames, so people can type just their username. |
| `ATPROTO_RESOLVE_TIMEOUT`       | no       | Milliseconds allowed to resolve an identity, such as a custom handle (default `5000`).                                                                               |
| `ATPROTO_OAUTH_JWT_PRIVATE_KEY` | no       | Private key, for longer sessions; see [Confidential OAuth client](#confidential-oauth-client).                                                                       |
| `DATABASE_PATH`                 | no       | SQLite file path. Defaults to `tmp/db.sqlite3`.                                                                                                                      |
| `DATABASE_AUTOMIGRATE`          | no       | Run pending migrations on start-up. Used in the Docker image.                                                                                                        |
| `SESSION_DRIVER`                | yes      | `cookie` (as in `.env.example`), `memory` or `database`.                                                                                                             |
| `OTEL_ENABLED`                  | no       | Enable OpenTelemetry, configured with the standard `OTEL_*` variables; see [Monitoring](#monitoring).                                                                |
| `PLAUSIBLE_ENABLED`             | no       | Send privacy-friendly analytics events to Plausible.                                                                                                                 |
| `VITE_ALIAS_HOSTS`              | no       | Comma-separated hosts the Vite dev server accepts besides the default (`localhost`).                                                                                 |

### Confidential OAuth client

With `ATPROTO_OAUTH_JWT_PRIVATE_KEY`, PDSs keep sessions up to 2 years total, 3 months without use.
Otherwise it is 2 weeks total.
This value must be an ES256 private key as JWK JSON with a `kid`.

### Monitoring

Logs are JSON on stdout.
For Prometheus metrics on `http://127.0.0.1:9464/metrics` (requests by route, Node.js runtime), set:

```sh
OTEL_ENABLED=true
OTEL_METRICS_EXPORTER=prometheus
OTEL_EXPORTER_PROMETHEUS_HOST=127.0.0.1
OTEL_TRACES_EXPORTER=none
OTEL_LOGS_EXPORTER=none
```

OpenTelemetry only starts from the build (`node ace build`).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, coding conventions and the pull request process, and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please do not report vulnerabilities in public issues. See [SECURITY.md](SECURITY.md) for how to report them privately.

## License and branding

The source code is released under the [MIT License](LICENSE). The Eurosky name, logo and branding, and the Eurosky terms of service and privacy notice, are **not** covered by that license. If you deploy or fork the Portal, read [trademarks.md](trademarks.md) first: you must use your own branding, legal documents and infrastructure.
