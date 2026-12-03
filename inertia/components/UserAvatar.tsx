import type { Data } from '@generated/data'
import { Avatar } from '~/lib/avatar'

export function UserAvatar({
  avatar,
}: {
  avatar: Data.Profile['avatar']
} & React.ComponentPropsWithoutRef<'div'>) {
  return (
    <Avatar
      className={`relative inline-block w-full h-full bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400`}
      src={avatar}
    />
  )
}
