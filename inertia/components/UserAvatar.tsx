import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { BlobLocator } from '#utils/blob'
import { Avatar } from '~/lib/avatar'
import { toBlobPdsUrl } from '~/utils/blob'

/**
 * Configuration.
 */
interface Properties {
  /**
   * Avatar, on the PDS of someone; default: none, an empty circle.
   */
  avatar: BlobLocator | undefined

  /**
   * Extra classes, such as a size.
   */
  className?: string | undefined
}

/**
 * Avatar of someone, from their profile record (see `ProfileService`).
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function UserAvatar({ avatar, className }: Properties): ReactNode {
  return (
    <Avatar
      className={clsx(
        className,
        'bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400'
      )}
      src={avatar ? toBlobPdsUrl(avatar) : undefined}
    />
  )
}
