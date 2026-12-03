import type { Data } from '@generated/data'
import { Head } from '@inertiajs/react'
import { Apps } from '~/components/Apps'
import { PageHeader } from '~/components/PageHeader'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'

export default function ApplicationsPage({
  favorites,
  sections,
}: InertiaProps<Data.Apps & { favorites: Array<string> | undefined }>) {
  const { tPlain, t } = useT()

  return (
    <div className="flex flex-col gap-10">
      <Head title={tPlain('sidebar.apps')} />
      <PageHeader description={t('apps.subheading')} title={t('sidebar.apps')} />
      <Apps favorites={favorites} sections={sections} />
    </div>
  )
}
