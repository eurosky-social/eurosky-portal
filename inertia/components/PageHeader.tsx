import type { ReactNode } from 'react'

interface Properties {
  /**
   * Class name.
   */
  className?: string

  /**
   * Description below the title.
   */
  description?: ReactNode

  /**
   * Title of the page.
   */
  title: ReactNode
}

/**
 * Title (`h1`) and description of a page.
 */
export function PageHeader(properties: Properties) {
  const { className, description, title } = properties

  return (
    <header className={className}>
      <h1 className="text-3xl/9 font-bold tracking-tight text-balance text-ink sm:text-4xl/11 dark:text-white">
        {title}
      </h1>
      {description ? (
        <p className="mt-2 text-neutral-500 dark:text-neutral-400">{description}</p>
      ) : undefined}
    </header>
  )
}
