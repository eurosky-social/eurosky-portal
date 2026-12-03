import type { ReactNode } from 'react'
import { links, localizeMigration } from '#shared/links'
import { Callout } from '~/lib/callout'
import { useT } from '~/lib/i18n'
import { NewTab } from './NewTab'

const linkClassName =
  'underline decoration-ink/50 hover:decoration-ink dark:decoration-white/50 dark:hover:decoration-white'

interface Properties {
  /**
   * Name of the host of the account (such as `Bluesky`).
   */
  host: string

  /**
   * URL of the migration tool.
   */
  migrationUrl: string
}

/**
 * Notice pointing someone whose account is hosted elsewhere to the migration
 * tool.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function MigrationNotice({ host, migrationUrl }: Properties): ReactNode {
  const { locale, t, tPlain } = useT()

  return (
    <Callout title={t('migrationAlert.titleHost', { host })}>
      <p>
        <MigrationText />
      </p>
      <p className="font-medium text-ink dark:text-white">
        <a href={localizeMigration(migrationUrl, locale)} className={linkClassName}>
          {tPlain('migrationAlert.cta')}
        </a>
      </p>
    </Callout>
  )
}

/**
 * What the migration tool does, and why not to make a new account instead.
 *
 * @returns
 *   Element.
 */
export function MigrationText(): ReactNode {
  const { locale, t } = useT()

  return t('migrationAlert.text', {
    link(chunks) {
      return (
        <a
          className={linkClassName}
          href={links.helpCantMigrate(locale)}
          rel="noopener noreferrer"
          target="_blank"
        >
          {chunks}
          <NewTab />
        </a>
      )
    },
  })
}
