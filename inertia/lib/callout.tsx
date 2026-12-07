import { XMarkIcon } from '@heroicons/react/20/solid'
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
export function Callout({ children, dismiss, icon: Icon, title }: Properties): ReactNode {
  return (
    <div className="flex items-start gap-3 rounded-xl bg-white/60 p-4 dark:bg-white/2.5">
      {Icon ? (
        <Icon
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-charcoal dark:text-neutral-400"
        />
      ) : undefined}
      <div className="min-w-0 flex-1 space-y-1 text-base/6 text-charcoal sm:text-sm/6 dark:text-neutral-400">
        <div className="font-semibold text-ink dark:text-white">{title}</div>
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
