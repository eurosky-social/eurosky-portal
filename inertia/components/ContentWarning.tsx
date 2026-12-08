import { EyeSlashIcon } from '@heroicons/react/20/solid'
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { useT } from '~/lib/i18n'

/**
 * Render something, blurred if labelled with a content warning:
 * not to be opened here (apps can show it), with the warning on top.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function ContentWarning({
  children,
  className,
  when,
}: {
  children: ReactNode
  className?: string | undefined
  when: boolean
}): ReactNode {
  const { t } = useT()

  if (!when) return <div className={className}>{children}</div>

  return (
    <div className="relative overflow-hidden rounded-lg">
      <div className={clsx(className, 'blur-sm select-none')} inert>
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <p className="flex items-center gap-2 rounded-full bg-white/80 px-3 py-1.5 text-sm font-semibold text-neutral-900 shadow-sm ring-1 ring-neutral-950/5 dark:bg-neutral-900/80 dark:text-white dark:ring-white/10">
          <EyeSlashIcon aria-hidden="true" className="size-4 shrink-0" />
          {t('activity.warning')}
        </p>
      </div>
    </div>
  )
}
