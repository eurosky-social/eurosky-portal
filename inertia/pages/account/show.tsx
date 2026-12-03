import { Form } from '@adonisjs/inertia/react'
import { Head, usePage } from '@inertiajs/react'
import { INVALID_HANDLE } from '@atproto/syntax'
import { useMemo } from 'react'
import type { Oauth2Connection } from '#services/oauth2_service'
import type { Jsonify } from '#shared/json'
import { hostName } from '#shared/hosts'
import { links } from '#shared/links'
import { NewTab } from '~/components/NewTab'
import { PageHeader } from '~/components/PageHeader'
import { Badge } from '~/lib/badge'
import { Button } from '~/lib/button'
import { ClickableCard } from '~/lib/card'
import { useT } from '~/lib/i18n'
import { LocalDate } from '~/lib/local-date'
import { Code, Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useAuth } from '~/utils/use_auth'

const rowClassName = 'grid grid-cols-1 gap-1 py-4 md:grid-cols-4'
const keyClassName = 'text-sm font-medium text-neutral-500 dark:text-neutral-400'
const valueClassName = 'col-span-3 text-sm text-neutral-950 dark:text-white'

/**
 * Properties.
 */
interface Properties {
  /**
   * Service to connect, on its own site, if any.
   */
  connect: Service | undefined

  /**
   * Connected services, if the person can connect services.
   */
  connections: Array<Oauth2Connection> | undefined

  /**
   * Email address, if shared with us.
   */
  email: string | undefined

  /**
   * Status of the email address;
   * two-factor sign-in needs a confirmed email.
   */
  emailStatus: 'confirmed' | 'twoFactor' | 'unconfirmed'
}

/**
 * Service to connect.
 */
interface Service {
  /**
   * Name.
   */
  name: string

  /**
   * URL of its connect page.
   */
  url: string
}

/**
 * Render the account of a person.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export default function AccountShowPage(properties: InertiaProps<Jsonify<Properties>>) {
  const { connect, connections, email, emailStatus } = properties
  const {
    props: { authorizationServer },
  } = usePage()
  const user = useAuth()
  const { locale, t, tPlain } = useT()

  const host = useMemo(() => {
    if (authorizationServer) return new URL(authorizationServer).host
  }, [authorizationServer])

  const name = authorizationServer ? hostName(authorizationServer) : undefined
  // Pages about the account on its PDS.
  const accountUrl = authorizationServer
    ? new URL('/account/u/' + encodeURIComponent(user.did) + '/', authorizationServer)
    : undefined
  const manageUrl = accountUrl ? new URL('manage', accountUrl).href : undefined
  const appsUrl = accountUrl ? new URL('apps', accountUrl).href : undefined

  return (
    <div className="space-y-6">
      <Head title={tPlain('sidebar.account')} />
      <PageHeader description={t('account.description')} title={t('sidebar.account')} />

      <dl className="divide-y divide-neutral-950/5 border-y border-neutral-950/5 dark:divide-white/5 dark:border-white/5">
        <div className={rowClassName}>
          <dt className={keyClassName}>{t('account.username')}</dt>
          <dd className={valueClassName}>
            {user.handle === INVALID_HANDLE ? (
              <>
                <Badge color="amber">{t('account.username.unconfirmed')}</Badge>
                <Text className="mt-1">
                  {t('account.username.unconfirmedText', {
                    link(chunks) {
                      return (
                        <a
                          className="font-semibold text-neutral-950 underline dark:text-white"
                          href={links.helpInvalidHandle(locale)}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {chunks}
                          <NewTab />
                        </a>
                      )
                    },
                  })}
                </Text>
              </>
            ) : (
              <>
                {user.handle ? (
                  <Code className="break-all">{user.handle}</Code>
                ) : (
                  t('account.noUsername')
                )}
                <Text className="mt-1">{t('account.username.text')}</Text>
              </>
            )}
          </dd>
        </div>
        <div className={rowClassName}>
          <dt className={keyClassName}>{t('account.did')}</dt>
          <dd className={valueClassName}>
            <Code className="break-all">{user.did}</Code>
            <Text className="mt-1">{t('account.did.text')}</Text>
          </dd>
        </div>
        {host ? (
          <div className={rowClassName}>
            <dt className={keyClassName}>{t('account.host')}</dt>
            <dd className={valueClassName}>
              {name ? name + ': ' : undefined}
              <Code className="break-all">{host}</Code>
              <Text className="mt-1">{t('account.host.text')}</Text>
            </dd>
          </div>
        ) : undefined}
        {email ? (
          <div className={rowClassName}>
            <dt className={keyClassName}>{t('account.email')}</dt>
            <dd className={valueClassName}>
              <Code className="break-all">{email}</Code>{' '}
              {emailStatus === 'unconfirmed' ? (
                <Badge color="amber">{t('account.email.unconfirmed')}</Badge>
              ) : emailStatus === 'twoFactor' ? (
                <Badge color="green">{t('account.email.twoFactor')}</Badge>
              ) : undefined}
              <Text className="mt-1">{t('account.email.text')}</Text>
              {emailStatus === 'unconfirmed' && manageUrl && host ? (
                <a
                  className="mt-2 inline-block text-sm font-semibold text-neutral-950 underline dark:text-white"
                  href={manageUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  {t('account.email.confirm', { host: name ?? host })}
                  <NewTab />
                </a>
              ) : undefined}
            </dd>
          </div>
        ) : undefined}
      </dl>

      {manageUrl && host ? (
        <ClickableCard
          className="block p-4"
          href={manageUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          <p className="font-semibold text-ink dark:text-white">
            {t('account.manage.link', { host: name ?? host })}
            <NewTab />
          </p>
          <Text>{t('account.manage.text')}</Text>
        </ClickableCard>
      ) : undefined}

      {appsUrl && host ? (
        <ClickableCard
          className="block p-4"
          href={appsUrl}
          rel="noopener noreferrer"
          target="_blank"
        >
          <p className="font-semibold text-ink dark:text-white">
            {t('account.apps.link', { host: name ?? host })}
            <NewTab />
          </p>
          <Text>{t('account.apps.text')}</Text>
        </ClickableCard>
      ) : undefined}

      {connections ? (
        <section className="space-y-6 pt-4">
          <div>
            <h2 className="text-xl font-semibold text-neutral-950 dark:text-white">
              {t('connections.title')}
            </h2>
            <p className="text-base text-neutral-500 dark:text-neutral-400">
              {t('connections.subtitle')}
            </p>
          </div>
          <div className="divide-y divide-neutral-950/5 border-y border-neutral-950/5 dark:divide-white/5 dark:border-white/5">
            {connections.length === 0 && !connect ? (
              <Text className="py-4">{t('connections.none')}</Text>
            ) : undefined}
            {connections.length === 0 ? undefined : (
              <ul className="divide-y divide-neutral-950/5 dark:divide-white/5">
                {connections.map((connection) => (
                  <li
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                    key={connection.clientId}
                  >
                    <div>
                      <p className="font-semibold text-ink dark:text-white">{connection.name}</p>
                      <Text>
                        {t('connections.since', {
                          date: <LocalDate value={connection.createdAt} />,
                        })}
                      </Text>
                    </div>
                    <Form
                      route="account.disconnect"
                      routeParams={{ clientId: connection.clientId }}
                    >
                      {({ processing }) => (
                        <Button disabled={processing} outline type="submit">
                          {t('connections.disconnect')}
                        </Button>
                      )}
                    </Form>
                  </li>
                ))}
              </ul>
            )}
            {connect ? (
              <div className="flex flex-wrap items-center justify-between gap-4 py-4">
                <p className="font-semibold text-ink dark:text-white">{connect.name}</p>
                <Button as="a" href={connect.url}>
                  {t('connections.connect', { name: connect.name })}
                </Button>
              </div>
            ) : undefined}
          </div>
        </section>
      ) : undefined}
    </div>
  )
}
