import { Head, usePage } from '@inertiajs/react'
import { INVALID_HANDLE } from '@atproto/syntax'
import { useMemo } from 'react'
import type { Jsonify } from '#shared/json'
import { hostName } from '#shared/hosts'
import { links } from '#shared/links'
import { NewTab } from '~/components/NewTab'
import { PageHeader } from '~/components/PageHeader'
import { Badge } from '~/lib/badge'
import Card, { ClickableCard } from '~/lib/card'
import { useT } from '~/lib/i18n'
import { Code, Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useAuth } from '~/utils/use_auth'

const rowClassName = 'grid grid-cols-1 gap-1 py-4 first:pt-0 last:pb-0 md:grid-cols-4'
const keyClassName = 'text-sm font-medium text-neutral-500 dark:text-neutral-400'
const valueClassName = 'col-span-3 text-sm text-neutral-950 dark:text-white'

/**
 * Properties.
 */
interface Properties {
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
 * Render the account of a person.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export default function AccountShowPage(properties: InertiaProps<Jsonify<Properties>>) {
  const { email, emailStatus } = properties
  const {
    props: { authorizationServer },
  } = usePage()
  const user = useAuth()
  const { locale, t, tPlain } = useT()

  const host = useMemo(() => {
    if (authorizationServer) return new URL(authorizationServer).host
  }, [authorizationServer])

  const name = authorizationServer ? hostName(authorizationServer) : undefined
  const manageUrl = authorizationServer
    ? new URL('/account/u/' + encodeURIComponent(user.did) + '/manage', authorizationServer).href
    : undefined

  return (
    <div className="space-y-6">
      <Head title={tPlain('account.title')} />
      <PageHeader title={t('account.title')} />

      <Card className="space-y-4 p-4">
        <dl>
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
        </dl>
      </Card>

      {email ? (
        <Card className="space-y-4 p-4">
          <dl>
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
              </dd>
            </div>
          </dl>
          {emailStatus === 'unconfirmed' && manageUrl && host ? (
            <a
              className="text-sm font-semibold text-neutral-950 underline dark:text-white"
              href={manageUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              {t('account.email.confirm', { host: name ?? host })}
              <NewTab />
            </a>
          ) : undefined}
        </Card>
      ) : undefined}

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
    </div>
  )
}
