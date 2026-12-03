import { PolicyForm } from '~/components/PolicyForm'
import { Text, TextLink } from '~/lib/text'
import type { InertiaProps } from '~/types'
import type { Data } from '@generated/data'
import { Head, usePage } from '@inertiajs/react'
import { localizeMigration } from '#shared/links'
import { FormPage } from '~/components/FormPage'
import { MigrationText } from '~/components/MigrationNotice'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import Layout from '~/layouts/default'
import { type ReactElement, useState } from 'react'

export default function CreateAccount(
  props: InertiaProps<{
    legalDocuments: Data.LegalDocuments
    migrationUrl?: string
  }>
) {
  const { migrationUrl } = props
  const { locale, tPlain, t } = useT()
  const { errors } = usePage().props
  const [creating, setCreating] = useState(Object.keys(errors).length > 0)

  return (
    <>
      <Head title={tPlain('createAccount.pageTitle')} />
      <FormPage>
        <h1 className="mx-auto max-w-4xl mb-2 text-center text-3xl leading-[1.08] font-bold tracking-tight text-balance text-ink dark:text-white sm:text-5xl">
          {t('createAccount.title')}
        </h1>
        {creating || !migrationUrl ? (
          <>
            <Text className="text-center text-neutral-600">{t('createAccount.subtitle')}</Text>
            <PolicyForm
              route="oauth.signup"
              terms={props.legalDocuments.terms}
              privacy={props.legalDocuments.privacy}
            />
          </>
        ) : (
          <>
            <Text className="text-center font-semibold text-ink! dark:text-white!">
              {t('migrationAlert.title')}
            </Text>
            <Text className="text-center">
              <MigrationText />
            </Text>
            <div className="my-6 flex flex-col gap-3">
              <Button as="a" className="w-full" href={localizeMigration(migrationUrl, locale)}>
                {t('createAccount.migrate')}
              </Button>
              <Button className="w-full" onClick={() => setCreating(true)} outline type="button">
                {t('createAccount.new')}
              </Button>
            </div>
          </>
        )}
        <Text className="text-center">
          {t('createAccount.haveAccount', {
            signIn(chunks) {
              return <TextLink route="auth.login">{chunks}</TextLink>
            },
          })}
        </Text>
      </FormPage>
    </>
  )
}

CreateAccount.layout = (page: ReactElement<Data.SharedProps>) => <Layout bleed>{page}</Layout>
