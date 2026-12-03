import clsx from 'clsx'
import type { ReactNode } from 'react'
import { Container } from '~/lib/container'

/**
 * Configuration.
 */
interface Properties {
  /**
   * Content of the panel.
   */
  children: ReactNode

  /**
   * Extra classes for the panel; default: none.
   */
  className?: string | undefined

  /**
   * Something to show above the panel, such as a callout; default: none.
   */
  notice?: ReactNode
}

/**
 * Page with a form (such as signing in), in an outlined panel.
 *
 * The panel has no outline on phones, where it fills the screen anyway.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function FormPage({ children, className, notice }: Properties): ReactNode {
  return (
    <div className="min-h-dvh-minus-35">
      <Container className="pt-6 pb-8 md:pt-12">
        <div className="mx-auto flex w-full flex-col gap-6 md:w-3/4 lg:w-1/2">
          {notice}
          <div
            className={clsx(
              className,
              'rounded-xl border border-stone-light p-6 max-sm:border-0 max-sm:p-0 dark:border-neutral-800'
            )}
          >
            {children}
          </div>
        </div>
      </Container>
    </div>
  )
}
