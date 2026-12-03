import { Form, type FormRouteProps } from '@adonisjs/inertia/react'
import { DocumentTextIcon, LockClosedIcon } from '@heroicons/react/24/solid'
import type { Root } from 'hast'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { ReactNode } from 'react'
import type { Jsonify } from '#shared/json'
import { Button } from '~/lib/button'
import { Checkbox, CheckboxField } from '~/lib/checkbox'
import { Details } from '~/lib/details'
import { ErrorMessage, Label } from '~/lib/fieldset'
import { links } from '#shared/links'
import { NewTab } from '~/components/NewTab'
import { useForm } from '@inertiajs/react'
import type { routes } from '@generated/registry'
import { useT } from '~/lib/i18n'

type Routes = keyof typeof routes
type PolicyFormProps<Route extends Routes> = {
  terms: Jsonify<Root>
  privacy: Jsonify<Root>
} & Pick<FormRouteProps<Route>, 'route'>

export function PolicyForm({ route, terms, privacy }: PolicyFormProps<Routes>) {
  const form = useForm({
    terms: false,
  })
  const { locale, t } = useT()

  return (
    <>
      <div className="flex flex-col my-4 gap-4">
        <PolicyDetails
          header={
            <span className="flex items-center gap-2">
              <DocumentTextIcon className="size-5 shrink-0 text-neutral-500 dark:text-neutral-400" />
              {t('sidebar.termsOfService')}
            </span>
          }
          document={terms}
        />
        <PolicyDetails
          header={
            <span className="flex items-center gap-2">
              <LockClosedIcon className="size-5 shrink-0 text-neutral-500 dark:text-neutral-400" />
              {t('sidebar.privacyPolicy')}
            </span>
          }
          document={privacy}
        />
      </div>
      <Form className="my-6" route={route}>
        {({ errors, processing }) => (
          <div className="flex flex-col gap-4">
            <div className="inline-block">
              <CheckboxField>
                <Checkbox
                  aria-invalid={errors.terms ? true : undefined}

                  name="terms"
                  value="1"
                  checked={form.data.terms}
                  onChange={(checked) => form.setData('terms', checked)}
                />
                <Label>
                  {t('policy.accept', {
                    terms(chunks) {
                      return (
                        <a
                          className="underline decoration-ink/50 hover:decoration-ink dark:decoration-white/50 dark:hover:decoration-white"
                          href={links.terms(locale)}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {chunks}
                          <NewTab />
                        </a>
                      )
                    },
                    privacy(chunks) {
                      return (
                        <a
                          className="underline decoration-ink/50 hover:decoration-ink dark:decoration-white/50 dark:hover:decoration-white"
                          href={links.privacy(locale)}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {chunks}
                          <NewTab />
                        </a>
                      )
                    },
                  })}
                </Label>
                {errors.terms && <ErrorMessage>{errors.terms}</ErrorMessage>}
              </CheckboxField>
            </div>
            <Button type="submit" className="mt-2" disabled={processing}>
              {t('login.continue')}
            </Button>
          </div>
        )}
      </Form>
    </>
  )
}

function PolicyDetails({ header, document }: { header: ReactNode; document: Jsonify<Root> }) {
  return (
    <Details className="legal-details" name="policy" summary={header}>
      <div className="markdown-document text-charcoal dark:text-neutral-400" lang="en">
        {toJsxRuntime(document, { Fragment, jsx, jsxs })}
      </div>
    </Details>
  )
}
