import clsx from 'clsx'
import type { ReactNode } from 'react'
import { toShortUrl } from '#shared/url'
import type { External } from '#utils/embed'
import { BlobImage } from '~/components/BlobImage'
import { frame, frameLink } from '~/components/embed/frame'
import { NewTab } from '~/components/NewTab'
import { useLinks } from '~/utils/links'
import { useLaunchUrl } from '~/utils/use_launcher'

/**
 * Render a link card;
 * links to the preferred app for things apps open.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function EmbedExternal({ embed }: { embed: External }): ReactNode {
  const launchUrl = useLaunchUrl(embed.url)
  const url = launchUrl ?? embed.url
  const href = useLinks() ? url : undefined

  return (
    <a
      className={clsx(frame, 'block', href && frameLink)}
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {embed.thumbnail ? (
        <BlobImage alt="" blob={embed.thumbnail} className="aspect-[1.91] w-full object-cover" />
      ) : undefined}
      <div className="p-3">
        <p className="text-sm font-medium text-neutral-900 dark:text-white">{embed.title}</p>
        {embed.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-neutral-500 dark:text-neutral-400">
            {embed.description}
          </p>
        ) : undefined}
        {url ? (
          <p className="mt-1 truncate text-xs text-neutral-500 dark:text-neutral-400">
            {toShortUrl(url)}
            {href ? <NewTab /> : undefined}
          </p>
        ) : undefined}
      </div>
    </a>
  )
}
