import clsx from 'clsx'
import { type ElementType, createElement } from 'react'

export function ClickableCard<As extends ElementType = 'a'>({
  className,
  as: asElement,
  children,
  ...props
}: React.ComponentPropsWithoutRef<As> & { as?: As; className?: string }) {
  return createElement(
    asElement ?? 'a',
    {
      className: clsx(
        className,
        'overflow-hidden rounded-xl border border-stone-light bg-white transition-colors hover:border-charcoal dark:border-neutral-800 dark:bg-neutral-900 dark:hover:border-neutral-500',
        'focus-visible:outline-2 focus-visible:outline-solid! focus-visible:outline-offset-2 focus-visible:outline-blue-600'
      ),
      ...props,
    },
    children
  )
}
