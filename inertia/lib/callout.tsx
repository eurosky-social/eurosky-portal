import { XMarkIcon } from '@heroicons/react/20/solid'
import clsx from 'clsx'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '~/lib/button'

/**
 * Configuration.
 */
interface Properties {
  /**
   * Text, such as paragraphs.
   */
  children: ReactNode

  /**
   * Close button; default: none.
   */
  dismiss?: { label: string; onClick: () => unknown } | undefined

  /**
   * Icon before the content; default: none.
   */
  icon?: LucideIcon | undefined

  /**
   * Title, such as a string or a heading.
   */
  title: ReactNode

  /**
   * Whether to show a warning, in amber; default: `false`.
   */
  warning?: boolean | undefined
}

/**
 * Callout: a tinted block of text that stands out from the page,
 * without looking like a card.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function Callout({ children, dismiss, icon: Icon, title, warning }: Properties): ReactNode {
  return (
    <div
      className={clsx(
        'flex items-start gap-3 rounded-xl p-4',
        warning ? 'bg-amber-50/60 dark:bg-amber-400/5' : 'bg-white/60 dark:bg-white/2.5'
      )}
    >
      {Icon ? (
        <Icon
          aria-hidden="true"
          className={clsx(
            'mt-0.5 size-5 shrink-0',
            warning ? 'text-amber-500 dark:text-amber-400' : 'text-charcoal dark:text-neutral-400'
          )}
        />
      ) : undefined}
      <div
        className={clsx(
          'min-w-0 flex-1 space-y-1 text-base/6 sm:text-sm/6',
          warning ? 'text-amber-900 dark:text-amber-200/80' : 'text-charcoal dark:text-neutral-400'
        )}
      >
        <div
          className={clsx(
            'font-semibold',
            warning ? 'text-amber-950 dark:text-amber-200' : 'text-ink dark:text-white'
          )}
        >
          {title}
        </div>
        {children}
      </div>
      {dismiss ? (
        <Button
          aria-label={dismiss.label}
          className="size-8! shrink-0 rounded-full! border-neutral-950/15! dark:border-white/20!"
          icon
          onClick={dismiss.onClick}
          title={dismiss.label}
        >
          <XMarkIcon data-slot="icon" />
        </Button>
      ) : undefined}
    </div>
  )
}
