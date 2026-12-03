import { ChevronDownIcon } from '@heroicons/react/20/solid'
import clsx from 'clsx'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'

/**
 * Configuration.
 */
interface Properties extends Omit<ComponentPropsWithoutRef<'details'>, 'children'> {
  /**
   * Content, shown when open.
   */
  children: ReactNode

  /**
   * What is always shown.
   */
  summary: ReactNode
}

/**
 * Disclosure: an outlined block that opens when clicked.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function Details({ children, className, summary, ...properties }: Properties): ReactNode {
  return (
    <details
      {...properties}
      className={clsx(
        className,
        'overflow-hidden rounded-xl border border-stone-light transition-colors hover:border-charcoal dark:border-neutral-800 dark:hover:border-neutral-600'
      )}
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 bg-cotton p-4 font-semibold text-ink transition-colors hover:bg-stone-light dark:bg-neutral-950 dark:text-white dark:hover:bg-neutral-900">
        {summary}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-5 shrink-0 text-charcoal dark:text-neutral-400"
        />
      </summary>
      <div className="border-t border-stone-light p-4 dark:border-neutral-800">{children}</div>
    </details>
  )
}
