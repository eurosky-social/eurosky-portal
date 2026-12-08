import { Head } from '@inertiajs/react'
import { PageHeader } from '~/components/PageHeader'
import { useT } from '~/lib/i18n'
import { TextLink } from '~/lib/text'

export default function ServerError() {
  const { tPlain, t } = useT()

  return (
    <>
      <Head title={tPlain('errors.serverError.title')} />
      <PageHeader
        description={t('errors.serverError.description', {
          home(chunks) {
            return <TextLink route="home">{chunks}</TextLink>
          },
        })}
        title={t('errors.serverError.heading')}
      />
    </>
  )
}
