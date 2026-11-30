import { Head, usePage } from '@inertiajs/react'
import { useMemo } from 'react'
import { hostName } from '#shared/hosts'
import { NewTab } from '~/components/NewTab'
import { PageHeader } from '~/components/PageHeader'
import Card, { ClickableCard } from '~/lib/card'
import { useT } from '~/lib/i18n'
import { Code, Text } from '~/lib/text'
import { useAuth } from '~/utils/use_auth'

const rowClassName = 'grid grid-cols-1 gap-1 py-4 first:pt-0 last:pb-0 md:grid-cols-4'
const keyClassName = 'text-sm font-medium text-neutral-500 dark:text-neutral-400'
const valueClassName = 'col-span-3 text-sm text-neutral-950 dark:text-white'

/**
 * Render the account of a person.
 *
 * @returns
 *   Element.
 */
export default function AccountShowPage() {
  const {
    props: { authorizationServer },
  } = usePage()
  const user = useAuth()
  const { t, tPlain } = useT()

  const host = useMemo(() => {
    if (authorizationServer) return new URL(authorizationServer).host
  }, [authorizationServer])
  const name = authorizationServer ? hostName(authorizationServer) : undefined

  return (
    <div className="space-y-6">
      <Head title={tPlain('account.title')} />
      <PageHeader title={t('account.title')} />

      <Card className="space-y-4 p-4">
        <dl>
          <div className={rowClassName}>
            <dt className={keyClassName}>{t('account.username')}</dt>
            <dd className={valueClassName}>
              {user.handle ? (
                <Code className="break-all">{user.handle}</Code>
              ) : (
                t('account.noUsername')
              )}
              <Text className="mt-1">{t('account.username.text')}</Text>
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

      {authorizationServer && host ? (
        <ClickableCard
          className="block p-4"
          href={
            new URL('/account/u/' + encodeURIComponent(user.did) + '/manage', authorizationServer)
              .href
          }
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
