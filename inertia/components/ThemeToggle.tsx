import { CheckIcon } from '@heroicons/react/16/solid'
import { LightBulbIcon, MoonIcon } from '@heroicons/react/24/solid'
import { usePage } from '@inertiajs/react'
import { useSyncExternalStore } from 'react'
import { themes } from '#shared/theme'
import { Dropdown, DropdownButton, DropdownItem, DropdownMenu } from '~/lib/dropdown'
import { useT } from '~/lib/i18n'
import { setTheme, snapshot, subscribe } from '~/utils/theme'

export function ThemeToggle({ className }: React.ComponentPropsWithoutRef<'div'>) {
  const chosen = usePage().props.theme
  const theme = useSyncExternalStore(subscribe, snapshot, () => chosen)
  const { t, tPlain } = useT()

  return (
    <Dropdown>
      <DropdownButton
        aria-label={tPlain('theme.choose')}
        className={className}
        icon
        title={tPlain('theme.choose')}
      >
        <LightBulbIcon className="dark:hidden" data-slot="icon" />
        <MoonIcon className="hidden dark:block" data-slot="icon" />
      </DropdownButton>
      <DropdownMenu anchor="bottom end">
        {themes.map((name) => (
          <DropdownItem
            aria-current={name === theme ? 'true' : undefined}
            key={name}
            onClick={() => setTheme(name)}
          >
            <span className="col-span-full flex w-full items-center justify-between gap-2">
              <span>{t(`theme.${name}`)}</span>
              {name === theme ? (
                <CheckIcon aria-hidden="true" className="size-4 shrink-0" />
              ) : undefined}
            </span>
          </DropdownItem>
        ))}
      </DropdownMenu>
    </Dropdown>
  )
}
