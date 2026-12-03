import { Head, router } from '@inertiajs/react'
import { type ReactNode, useState } from 'react'
import type { GetRecordsReadyResult, GetRecordsResult } from '#services/activity_service'
import { type ActivityTab, activityKinds } from '#shared/activity'
import { urlFor } from '~/client'
import { kindIcons } from '~/components/ActivityItem'
import { ActivityList } from '~/components/ActivityList'
import { CountTabs } from '~/components/CountTabs'
import { NoActivity } from '~/components/NoActivity'
import { PageHeader } from '~/components/PageHeader'
import { UnderConstruction } from '~/components/UnderConstruction'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { usePoll } from '~/utils/use_poll'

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

  usePoll(result.state === 'syncing')

  return (
    <div className="flex flex-col gap-y-6">
      <Head title={tPlain('sidebar.activity')} />
      <PageHeader description={t('activity.description')} title={t('sidebar.activity')} />

      <UnderConstruction>{t('activity.underConstruction.text')}</UnderConstruction>

      <Text aria-live="polite" className="text-center empty:hidden" role="status">
        {result.state === 'syncing' ? t('dashboard.activity.syncing') : undefined}
      </Text>

      {result.state === 'syncing' ? undefined : result.total === 0 && result.kind === 'all' ? (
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
function ActivityBrowser({ result }: { result: GetRecordsReadyResult }): ReactNode {
  const { activities, counts, kind, next, snapshot, total } = result
  const { t, tPlain } = useT()
  const [error, setError] = useState<string | undefined>()
  const [loading, setLoading] = useState<boolean>(false)
  let all = 0
  for (const count of Object.values(counts)) all += count
  // Kinds someone has, and the selected one.
  const tabs: Array<ActivityTab> = [
    'all',
    ...activityKinds.filter((d) => counts[d] > 0 || d === kind),
  ]

  return (
    <>
      <CountTabs
        onChange={switchTab}
        selected={kind}
        tabs={tabs.map(function (tab) {
          const count = tab === 'all' ? all : counts[tab]
          return {
            count,
            countLabel: tPlain('activity.count', { count }),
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

      {activities.length === 0 ? undefined : (
        <div className="flex flex-col items-center gap-3">
          <Text aria-live="polite">
            {t('activity.showing', { count: activities.length, total })}
          </Text>
          <Button disabled={loading || !next} onClick={loadMore} outline>
            {t('activity.loadMore')}
          </Button>
        </div>
      )}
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
      { after: next, kind, snapshot: snapshot ?? undefined },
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
        only: ['activities', 'counts', 'kind', 'next', 'snapshot', 'total'],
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
