import type { ReactNode } from 'react'
import { muRkey } from '#shared/apps'
import { useT } from '~/lib/i18n'
import { Text, TextLink } from '~/lib/text'

/**
 * Render that there is no activity yet, with links to apps that make some.
 *
 * @returns
 *   Element.
 */
export function NoActivity(): ReactNode {
  const { t } = useT()

  return (
    <Text className="text-center">
      {t('activity.empty', {
        apps(chunks) {
          return <TextLink route="discover.apps">{chunks}</TextLink>
        },
        mu(chunks) {
          return (
            <TextLink route="discover.app" routeParams={{ rkey: muRkey }}>
              {chunks}
            </TextLink>
          )
        },
      })}
    </Text>
  )
}
