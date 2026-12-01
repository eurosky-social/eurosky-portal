import { Head, router } from '@inertiajs/react'
import type { GetRecordsResult } from '#services/activity_service'
import { activityPageSize } from '#shared/activity'
import { urlFor } from '~/client'
import { ActivityList } from '~/components/ActivityList'
import { NoActivity } from '~/components/NoActivity'
import { PageHeader } from '~/components/PageHeader'
import { UnderConstruction } from '~/components/UnderConstruction'
import { Button } from '~/lib/button'
import Card from '~/lib/card'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'
import { usePoll } from '~/utils/use_poll'

export default function Activity(result: InertiaProps<GetRecordsResult>) {
  const { t, tPlain } = useT()

  usePoll(result.state === 'syncing')

  return (
    <div className="flex flex-col gap-y-6">
      <Head title={tPlain('sidebar.activity')} />
      <PageHeader
        description={t('activity.description')}
        status={result.state === 'syncing' ? t('dashboard.activity.syncing') : undefined}
        title={t('sidebar.activity')}
      />

      <UnderConstruction>{t('activity.underConstruction.text')}</UnderConstruction>

      {result.state === 'syncing' ? null : result.activities.length === 0 ? (
        <Card className="p-4">
          <NoActivity />
        </Card>
      ) : (
        <>
          <ActivityList activities={result.activities} />
          <div className="flex flex-col items-center gap-3">
            <Text aria-live="polite">
              {t('activity.showing', { count: result.activities.length, total: result.total })}
            </Text>
            <Button disabled={result.activities.length >= result.total} onClick={more} outline>
              {t('activity.loadMore')}
            </Button>
          </div>
        </>
      )}
    </div>
  )

  function more() {
    if (result.state !== 'ready') return
    router.get(
      urlFor('activity.show'),
      { limit: result.activities.length + activityPageSize, snapshot: result.snapshot },
      { only: ['activities'], preserveScroll: true, preserveState: true }
    )
  }
}
