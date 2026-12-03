import { Form } from '@adonisjs/inertia/react'
import { Head, usePage } from '@inertiajs/react'
import { FormPage } from '~/components/FormPage'
import { UserAvatar } from '~/components/UserAvatar'
import { ChevronRightIcon, XMarkIcon } from '@heroicons/react/20/solid'
import type { BlobLocator } from '#utils/blob'
import { Button } from '~/lib/button'
import { ClickableCard } from '~/lib/card'
import { ErrorMessage, Field, FieldGroup, Label } from '~/lib/fieldset'
import { Input } from '~/lib/input'
import { Text, TextLink } from '~/lib/text'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'
import { MigrationNotice } from '~/components/MigrationNotice'
import { NewTab } from '~/components/NewTab'
import { links } from '#shared/links'
import Layout from '~/layouts/default'
import { type ReactElement, useState } from 'react'
import type { Data } from '@generated/data'

export default function Login({
  lastAccounts,
  migrationUrl,
}: InertiaProps<{
  lastAccounts: Array<{
    avatar: BlobLocator | undefined
    did: string
    displayName: string | undefined
    handle: string
  }>
  migrationUrl?: string
}>) {
  const { locale, tPlain, t } = useT()
  const { errors } = usePage().props
  const [otherAccount, setOtherAccount] = useState(false)
  const offerLast = lastAccounts.length > 0 && !otherAccount && !errors.input

  return (
    <>
      <Head title={tPlain('nav.signIn')} />
      <FormPage>
        <h1 className="mx-auto max-w-4xl mb-2 text-center text-3xl leading-[1.08] font-bold tracking-tight text-balance text-ink dark:text-white sm:text-5xl">
          {t('login.title')}
        </h1>
        <Text className="text-center">
          {t(offerLast ? 'login.subtitleLast' : 'login.subtitle')}
        </Text>
        {offerLast ? (
          <div className="my-6 flex flex-col gap-3">
            {lastAccounts.map((account) => (
              <div className="flex items-center gap-2" key={account.did}>
                <Form className="min-w-0 flex-1" route="oauth.login">
                  {({ processing }) => (
                    <>
                      <input name="input" type="hidden" value={account.did} />
                      <ClickableCard
                        as="button"
                        className="flex w-full items-center gap-3 p-3 text-left"
                        disabled={processing}
                        type="submit"
                      >
                        <UserAvatar avatar={account.avatar} className="size-10 shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink dark:text-white">
                            {account.displayName || account.handle}
                          </span>
                          {account.displayName ? (
                            <span className="block truncate text-sm text-neutral-500 dark:text-neutral-400">
                              @{account.handle}
                            </span>
                          ) : undefined}
                        </span>
                        <ChevronRightIcon
                          aria-hidden="true"
                          className="size-5 shrink-0 text-neutral-400"
                        />
                      </ClickableCard>
                    </>
                  )}
                </Form>
                <Form route="auth.forget" routeParams={{ did: account.did }}>
                  {({ processing }) => (
                    <Button
                      aria-label={tPlain('login.forgetAccount', { handle: account.handle })}
                      className="size-8! shrink-0 rounded-full! border-neutral-950/15! dark:border-white/20!"
                      disabled={processing}
                      icon
                      title={tPlain('login.forgetAccount', { handle: account.handle })}
                      type="submit"
                    >
                      <XMarkIcon data-slot="icon" />
                    </Button>
                  )}
                </Form>
              </div>
            ))}
            <Button className="w-full" onClick={() => setOtherAccount(true)} outline type="button">
              {t('login.otherAccount')}
            </Button>
          </div>
        ) : (
          <Form className="my-6" route="oauth.login">
            {({ errors, processing }) => (
              <FieldGroup>
                <Field>
                  <Label>{t('login.handleLabel')}</Label>
                  <Input
                    invalid={Boolean(errors.input)}
                    name="input"
                    type="text"
                    placeholder="sebastian.eurosky.social"
                    // Input fields turn into `old_$field` on output.
                    // See `createFieldError` in `app/utils/errors.ts`.
                    defaultValue={
                      ('old_input' in errors &&
                        typeof errors.old_input === 'string' &&
                        errors.old_input) ||
                      ''
                    }
                    required
                    autoFocus={otherAccount}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  {errors.input && <ErrorMessage>{errors.input}</ErrorMessage>}
                </Field>
                {migrationUrl && 'migrate' in errors && typeof errors.migrate === 'string' ? (
                  <MigrationNotice host={errors.migrate} migrationUrl={migrationUrl} />
                ) : undefined}
                <Field className="mt-2 flex justify-end justify-items-stretch">
                  <Button type="submit" className="w-full" disabled={processing}>
                    {t('login.continue')}
                  </Button>
                </Field>
              </FieldGroup>
            )}
          </Form>
        )}
        <Text className="text-center">
          {t('login.noAccount', {
            signUp(chunks) {
              return <TextLink route="account.create">{chunks}</TextLink>
            },
          })}
        </Text>
        {offerLast ? undefined : (
          <Text className="text-center">
            {t('login.forgotPassword', {
              link(chunks) {
                return (
                  <a
                    className="text-neutral-950 underline decoration-neutral-950/50 hover:decoration-neutral-950 dark:text-white dark:decoration-white/50 dark:hover:decoration-white"
                    href={links.helpPasswordReset(locale)}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {chunks}
                    <NewTab />
                  </a>
                )
              },
            })}
          </Text>
        )}
      </FormPage>
    </>
  )
}

Login.layout = (page: ReactElement<Data.SharedProps>) => <Layout bleed>{page}</Layout>
