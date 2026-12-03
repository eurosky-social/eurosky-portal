import { PolicyForm } from '~/components/PolicyForm'
import { Text, TextLink } from '~/lib/text'
import type { InertiaProps } from '~/types'
import type { Data } from '@generated/data'
import { Head } from '@inertiajs/react'
import { FormPage } from '~/components/FormPage'
import { useT } from '~/lib/i18n'
import { MigrationNotice } from '~/components/MigrationNotice'
import Layout from '~/layouts/default'
import type { ReactElement } from 'react'

export default function CreateAccount(
  props: InertiaProps<{
    legalDocuments: Data.LegalDocuments
    migrationUrl?: string
  }>
) {
  const { tPlain, t } = useT()
  return (
    <>
      <Head title={tPlain('createAccount.pageTitle')} />
      <FormPage
        notice={
          props.migrationUrl ? <MigrationNotice migrationUrl={props.migrationUrl} /> : undefined
        }
      >
        <h1 className="mx-auto max-w-4xl mb-2 text-center text-3xl leading-[1.08] font-bold tracking-tight text-balance text-ink dark:text-white sm:text-5xl">
          {t('createAccount.title')}
        </h1>
        <Text className="text-center text-neutral-600">{t('createAccount.subtitle')}</Text>
        <PolicyForm
          route="oauth.signup"
          terms={props.legalDocuments.terms}
          privacy={props.legalDocuments.privacy}
        />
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
