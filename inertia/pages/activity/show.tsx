import { Head, router } from '@inertiajs/react'
import { type ReactNode, useState } from 'react'
import type { GetRecordsResult } from '#services/activity_service'
import { type ActivityTab, activityTabs } from '#shared/activity'
import { urlFor } from '~/client'
import { kindIcons } from '~/components/ActivityItem'
import { ActivityList } from '~/components/ActivityList'
import { CountTabs } from '~/components/CountTabs'
import { NoActivity } from '~/components/NoActivity'
import { PageHeader } from '~/components/PageHeader'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'

/**
 * Render the activity page.
 *
 * @param result
 *   Properties.
 * @returns
 *   Element.
 */
export default function Activity(result: InertiaProps<GetRecordsResult>): ReactNode {
  const { t, tPlain } = useT()

  return (
    <div className="flex flex-col gap-y-6">
      <Head title={tPlain('sidebar.activity')} />
      <PageHeader description={t('activity.description')} title={t('sidebar.activity')} />

      {result.activities.length === 0 && result.kind === 'all' ? (
        <NoActivity />
      ) : (
        <ActivityBrowser result={result} />
      )}
    </div>
  )
}

/**
 * Render activity in tabs, with more on request.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function ActivityBrowser({ result }: { result: GetRecordsResult }): ReactNode {
  const { activities, kind, next } = result
  const { t, tPlain } = useT()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState<boolean>(false)

  return (
    <>
      <CountTabs
        onChange={switchTab}
        selected={kind}
        tabs={activityTabs.map(function (tab) {
          return {
            icon: tab === 'all' ? undefined : kindIcons[tab],
            label: t(`activity.tab.${tab}`),
            labelPlain: tPlain(`activity.tab.${tab}`),
            tab,
          }
        })}
      >
        {activities.length === 0 ? (
          <Text className="mt-6 text-center">{t('activity.emptyKind')}</Text>
        ) : (
          <div className="mt-6">
            <ActivityList activities={activities} />
          </div>
        )}
      </CountTabs>

      {next ? (
        <div className="flex flex-col items-center gap-3">
          <Button disabled={loading} onClick={loadMore} outline>
            {t('activity.loadMore')}
          </Button>
        </div>
      ) : undefined}
      <div role="alert">
        {error ? (
          <p className="text-base/6 text-red-600 sm:text-sm/6 dark:text-red-400">{error}</p>
        ) : undefined}
      </div>
    </>
  )

  function loadMore(): undefined {
    if (!next) return
    router.get(
      urlFor('activity.show'),
      { after: next, kind },
      {
        onError,
        onFinish() {
          setLoading(false)
          router.replace({ preserveScroll: true, preserveState: true })
        },
        onStart() {
          setLoading(true)
        },
        onSuccess,
        only: ['activities', 'next'],
        preserveScroll: true,
        preserveState: true,
        preserveUrl: true,
      }
    )
  }

  function switchTab(tab: ActivityTab): undefined {
    if (tab === kind) return
    router.get(
      urlFor('activity.show'),
      { kind: tab },
      {
        onError,
        onSuccess,
        only: ['activities', 'kind', 'next'],
        preserveScroll: true,
        preserveState: true,
        reset: ['activities'],
      }
    )
  }

  function onError(): undefined {
    setError(tPlain('activity.loadError'))
  }

  function onSuccess(): undefined {
    setError(undefined)
  }
}
