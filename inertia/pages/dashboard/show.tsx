import { useCallback, useEffect } from 'react'
import { Head, router as inertiaRouter } from '@inertiajs/react'
import type { ActivityRow, GetRecordsResult } from '#services/activity_service'
import type { LauncherApp } from '#services/atstore_service'
import type { ProfileRecord } from '#services/profile_service'
import { ActivityList } from '~/components/ActivityList'
import { NoActivity } from '~/components/NoActivity'
import { UserAvatar } from '~/components/UserAvatar'
import { Badge } from '~/lib/badge'
import { Button } from '~/lib/button'
import { Callout } from '~/lib/callout'
import { ClickableCard } from '~/lib/card'
import { Link } from '~/lib/link'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useAuth } from '~/utils/use_auth'
import type { Data } from '@generated/data'
import { AppGrid } from '~/components/AppGrid'
import { client } from '~/client'
import { useRouter } from '@adonisjs/inertia/react'
import { INVALID_HANDLE } from '@atproto/syntax'
import { useT } from '~/lib/i18n'

export default function Dashboard({
  activities,
  activityState,
  apps,
  appsKind,
  favorites,
  profile,
  showWelcomeMessage,
}: InertiaProps<{
  activities: ActivityRow[]
  activityState: GetRecordsResult['state']
  apps: Data.AppSummary[]
  appsKind: 'featured' | 'yours'
  favorites: Array<string>
  launcherApps: Array<LauncherApp>
  profile: ProfileRecord | undefined
  showWelcomeMessage: boolean
}>) {
  const user = useAuth()
  const router = useRouter()
  const { t, tPlain } = useT()
  const isHandleInvalid = user.handle === INVALID_HANDLE

  const dismissWelcome = useCallback(async () => {
    await client.api.account.dismissWelcome({})
    router.visit({ route: 'dashboard.show' }, { only: ['showWelcomeMessage'] })
  }, [])

  useEffect(() => {
    if (activityState !== 'syncing') return
    const timeout = setTimeout(() => {
      inertiaRouter.reload({ only: ['activities', 'activityState'] })
    }, 5_000)
    return () => clearTimeout(timeout)
  }, [activityState])

  return (
    <div className="flex flex-col gap-y-6">
      <Head title={tPlain('sidebar.dashboard')} />
      <h1 className="sr-only">{t('sidebar.dashboard')}</h1>
      {showWelcomeMessage && (
        <section>
          <Callout
            dismiss={{ label: tPlain('dashboard.welcome.dismiss'), onClick: dismissWelcome }}
            title={<h2>{t('dashboard.welcome.heading')}</h2>}
          >
            <p>{t('dashboard.welcome.text')}</p>
            {isHandleInvalid ? undefined : (
              <p>
                {t('dashboard.welcome.handle', {
                  handle: user.handle,
                  strong(chunks) {
                    return (
                      <strong className="font-semibold whitespace-pre text-ink dark:text-white">
                        {chunks}
                      </strong>
                    )
                  },
                })}
              </p>
            )}
          </Callout>
        </section>
      )}
      <ClickableCard as={Link} className="block p-3 md:p-4" route="account.show">
        <div className="flex flex-row justify-between">
          <div className="flex flex-row gap-6">
            <div className="size-14 md:size-20 md:self-center">
              <UserAvatar avatar={profile?.avatar} className="relative inline-block size-full" />
            </div>
            <div className="flex flex-col justify-center">
              <h2 className="text-lg/8 font-semibold text-neutral-950 sm:text-2xl/8 dark:text-white">
                {profile?.displayName
                  ? t('dashboard.greeting.withName', { name: profile.displayName })
                  : t('dashboard.greeting.plain')}
              </h2>
              {isHandleInvalid ? (
                <div>
                  <Badge color="amber">{t('dashboard.unconfirmedUsername')}</Badge>
                </div>
              ) : user.handle ? (
                <Text className="text-neutral-500! dark:text-neutral-400!">@{user.handle}</Text>
              ) : undefined}
            </div>
          </div>
        </div>
      </ClickableCard>
      <div className="pt-4">
        <h2 className="text-xl font-semibold text-neutral-950 dark:text-white">
          {t('dashboard.activity.heading')}
        </h2>
        <p className="text-base text-neutral-500 dark:text-neutral-400 mb-6">
          {t('dashboard.activity.subheading')}
        </p>

        {activityState === 'syncing' ? (
          <Text aria-live="polite" className="text-center" role="status">
            {t('dashboard.activity.syncing')}
          </Text>
        ) : activities.length === 0 ? (
          <NoActivity />
        ) : (
          <ActivityList activities={activities} />
        )}

        <div className="mt-6 flex justify-center">
          <Button route="activity.show" className="w-full sm:w-auto">
            {t('dashboard.activity.viewAll')}
          </Button>
        </div>
      </div>

      <div className="pt-4">
        <h2 className="text-xl font-semibold text-neutral-950 dark:text-white">
          {t(appsKind === 'yours' ? 'sidebar.favoriteApps' : 'dashboard.featuredApps.heading')}
        </h2>
        <p className="text-base text-neutral-500 dark:text-neutral-400 mb-6">
          {t(appsKind === 'yours' ? 'dashboard.yourApps.text' : 'dashboard.featuredApps.text')}
        </p>

        <AppGrid apps={apps} favorites={favorites} />

        <div className="mt-6 flex justify-center">
          <Button
            route={appsKind === 'yours' ? 'dashboard.apps' : 'discover.apps'}
            className="w-full sm:w-auto"
          >
            {t(
              appsKind === 'yours'
                ? 'dashboard.yourApps.viewAll'
                : 'dashboard.featuredApps.browseMore'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
