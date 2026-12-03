import { PolicyForm } from '~/components/PolicyForm'
import type { InertiaProps } from '~/types'
import type { Data } from '@generated/data'
import { Head } from '@inertiajs/react'
import { TriangleAlert } from 'lucide-react'
import { FormPage } from '~/components/FormPage'
import { Callout } from '~/lib/callout'
import { Form } from '@adonisjs/inertia/react'
import { Button } from '~/lib/button'
import { Text } from '~/lib/text'
import { useT } from '~/lib/i18n'

export default function Onboarding(
  props: InertiaProps<{
    termsUpdated: boolean
    privacyUpdated: boolean
    legalDocuments: Data.LegalDocuments
  }>
) {
  const { tPlain, t } = useT()

  return (
    <>
      <Head title={tPlain('onboarding.pageTitle')} />
      <FormPage
        notice={
          <UpdateNotice termsUpdated={props.termsUpdated} privacyUpdated={props.privacyUpdated} />
        }
      >
        <h1 className="mx-auto max-w-4xl mb-2 text-center text-3xl leading-[1.08] font-bold tracking-tight text-balance text-ink dark:text-white sm:text-5xl">
          {t('onboarding.title')}
        </h1>
        <PolicyForm
          route="account.store_acceptance"
          terms={props.legalDocuments.terms}
          privacy={props.legalDocuments.privacy}
        />
        {(props.termsUpdated || props.privacyUpdated) && (
          <Text className="text-center">
            {t('onboarding.alternative', {
              logout(chunks) {
                return (
                  <Form route="oauth.logout" className="inline-flex">
                    <Button type="submit" link>
                      {chunks}
                    </Button>
                  </Form>
                )
              },
            })}
          </Text>
        )}
      </FormPage>
    </>
  )
}

function UpdateNotice({
  termsUpdated,
  privacyUpdated,
}: {
  termsUpdated: boolean
  privacyUpdated: boolean
}) {
  const { tPlain } = useT()
  let title: string | undefined

  if (privacyUpdated && termsUpdated) {
    title = tPlain('onboarding.notice.bothUpdated')
  } else if (privacyUpdated) {
    title = tPlain('onboarding.notice.privacyUpdated')
  } else if (termsUpdated) {
    title = tPlain('onboarding.notice.termsUpdated')
  }

  if (!title) {
    return
  }

  return (
    <Callout icon={TriangleAlert} title={title}>
      <p>{tPlain('onboarding.notice.text')}</p>
    </Callout>
  )
}
