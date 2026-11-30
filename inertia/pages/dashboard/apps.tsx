import type { Data } from '@generated/data'
import { Head } from '@inertiajs/react'
import { AppGrid } from '~/components/AppGrid'
import { Button } from '~/lib/button'
import Card, { ClickableCard } from '~/lib/card'
import { Link } from '~/lib/link'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { PageHeader } from '~/components/PageHeader'
import { useT } from '~/lib/i18n'

export default function YourApps({
  apps,
  favorites,
}: InertiaProps<{
  apps: Data.AppSummary[]
  favorites: Array<string>
}>) {
  const { t, tPlain } = useT()

  return (
    <div className="flex flex-col gap-y-6">
      <Head title={tPlain('sidebar.favoriteApps')} />
      <PageHeader description={t('yourApps.subheading')} title={t('sidebar.favoriteApps')} />

      {apps.length === 0 ? (
        <Card className="p-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <Text>{t('yourApps.empty')}</Text>
          <Button route="discover.apps" className="w-full sm:w-auto">
            {t('yourApps.browse')}
          </Button>
        </Card>
      ) : (
        <>
          <AppGrid apps={apps} favorites={favorites} />
          <ClickableCard as={Link} className="block p-4" route="discover.apps">
            <p className="font-semibold text-ink dark:text-white">{t('yourApps.discover.link')}</p>
            <Text>{t('yourApps.discover.text')}</Text>
          </ClickableCard>
        </>
      )}
    </div>
  )
}
