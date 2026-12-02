import type { AtUriString } from '@atproto/lex'
import { CheckIcon, ChevronDownIcon, HeartIcon } from '@heroicons/react/16/solid'
import clsx from 'clsx'
import { Avatar } from '~/lib/avatar'
import { Button } from '~/lib/button'
import { Dropdown, DropdownButton, DropdownItem, DropdownMenu } from '~/lib/dropdown'
import { prefer } from '~/utils/apps'
import { useLauncher } from '~/utils/use_launcher'
import { NewTab } from '~/components/NewTab'
import { useT } from '~/lib/i18n'

interface Properties {
  uri: AtUriString
}

export function OpenWith({ uri }: Properties) {
  const { t, tPlain } = useT()
  const { choice, choices, launcherApps, value } = useLauncher(uri)

  if (!choice) return

  const [preferredUri, preferredUrl] = choice
  const preferredApp = launcherApps.find((app) => app.atUri === preferredUri)
  const preferredName = preferredApp?.name ?? new URL(preferredUrl).hostname

  return (
    <span className="inline-flex">
      <Button
        as="a"
        className="-mr-px rounded-r-none"
        href={preferredUrl}
        outline
        rel="noreferrer"
        target="_blank"
      >
        {t('apps.openWith', { name: preferredName })}
        <NewTab icon={false} />
      </Button>
      <Dropdown>
        <DropdownButton className="rounded-l-none px-2 sm:px-1.5" outline>
          <ChevronDownIcon aria-hidden="true" className="size-4" />
          <span className="sr-only">{t('apps.chooseAppToOpen')}</span>
        </DropdownButton>
        <DropdownMenu anchor="bottom end">
          {choices.map(([appUri, url]) => {
            const app = launcherApps.find((app) => app.atUri === appUri)
            const name = app?.name ?? new URL(url).hostname

            return (
              <DropdownItem
                aria-current={appUri === preferredUri ? 'true' : undefined}
                key={appUri}
                onClick={() => {
                  prefer(appUri, value)
                }}
              >
                <span className="col-span-full flex w-full items-center gap-2">
                  {app ? (
                    <Avatar
                      className="size-5 shrink-0 bg-neutral-100 outline-none! dark:bg-neutral-800"
                      square
                      src={app.iconUrl}
                    />
                  ) : undefined}
                  <span className="grow" lang="en">
                    {name}
                  </span>
                  {app?.favorite ? (
                    <HeartIcon
                      aria-label={tPlain('apps.favorited')}
                      className="size-4 shrink-0 text-rose-500"
                      role="img"
                    />
                  ) : undefined}
                  <CheckIcon
                    aria-hidden="true"
                    className={clsx('size-4 shrink-0', appUri !== preferredUri && 'invisible')}
                  />
                </span>
              </DropdownItem>
            )
          })}
        </DropdownMenu>
      </Dropdown>
    </span>
  )
}
