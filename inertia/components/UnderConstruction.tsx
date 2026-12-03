import { TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { links } from '#shared/links'
import { NewTab } from '~/components/NewTab'
import { Callout } from '~/lib/callout'
import { useT } from '~/lib/i18n'

interface Properties {
  /**
   * What is (not yet) there.
   */
  children: ReactNode
}

/**
 * Render a notice that a page is in development, with a link to give
 * feedback.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function UnderConstruction(properties: Properties): ReactNode {
  const { locale, t } = useT()

  return (
    <Callout icon={TriangleAlert} title={t('underConstruction.title')} warning>
      <p>{properties.children}</p>
      <p>
        <a
          className="font-semibold underline hover:text-amber-950 dark:hover:text-amber-100"
          href={links.feedback(locale)}
          rel="noopener noreferrer"
          target="_blank"
        >
          {t('beta.giveFeedback')}
          <NewTab />
        </a>
      </p>
    </Callout>
  )
}
