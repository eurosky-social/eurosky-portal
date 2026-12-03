import { Form } from '@adonisjs/inertia/react'
import { Head } from '@inertiajs/react'
import { FormPage } from '~/components/FormPage'
import type { Jsonify } from '#shared/json'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import type { InertiaProps } from '~/types'

/**
 * Properties.
 */
interface ClientProperties {
  /**
   * Name of the service asking.
   */
  clientName: string

  /**
   * Handle (or DID) of the account to connect.
   */
  handle: string
}

interface ErrorProperties {
  /**
   * Request cannot be shown.
   */
  error: 'invalidClient'
}

/**
 * Render the page where people agree to connect a service.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export default function AuthorizePage(
  properties: InertiaProps<Jsonify<ClientProperties | ErrorProperties>>
) {
  const { t, tPlain } = useT()

  return (
    <>
      <Head title={tPlain('oauth2.pageTitle')} />
      <FormPage className="space-y-4">
        {'error' in properties ? (
          <>
            <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-ink dark:text-white">
              {t('oauth2.invalidTitle')}
            </h1>
            <Text className="text-center">{t('oauth2.invalidText')}</Text>
          </>
        ) : (
          <>
            <h1 className="text-center text-3xl font-bold tracking-tight text-balance text-ink dark:text-white">
              {t('oauth2.title', { name: properties.clientName })}
            </h1>
            <Text>{t('oauth2.account', { handle: properties.handle })}</Text>
            <Text>{t('oauth2.media', { name: properties.clientName })}</Text>
            <Text>{t('oauth2.public')}</Text>
            <Text>{t('oauth2.disconnect')}</Text>
            <div className="flex flex-wrap justify-center gap-4">
              <Form route="oauth2.decide">
                {({ processing }) => (
                  <>
                    <input name="decision" type="hidden" value="deny" />
                    <Button disabled={processing} outline type="submit">
                      {t('oauth2.deny')}
                    </Button>
                  </>
                )}
              </Form>
              <Form route="oauth2.decide">
                {({ processing }) => (
                  <>
                    <input name="decision" type="hidden" value="allow" />
                    <Button disabled={processing} type="submit">
                      {t('oauth2.allow')}
                    </Button>
                  </>
                )}
              </Form>
            </div>
          </>
        )}
      </FormPage>
    </>
  )
}
