import * as Headless from '@headlessui/react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useT } from '~/lib/i18n'
import { formatList } from '~/utils/list'
import { formatNumber } from '~/utils/number'

/**
 * Tab with a count.
 */
export interface CountTab<Tab extends string> {
  /**
   * Count, if known.
   */
  count?: number | undefined

  /**
   * Count, in words, for screen readers (example: `12 files`), if known.
   */
  countLabel?: string | undefined

  /**
   * Icon, if any.
   */
  icon?: LucideIcon | undefined

  /**
   * Label.
   */
  label: ReactNode

  /**
   * Label, as plain text.
   */
  labelPlain: string

  /**
   * Value.
   */
  tab: Tab
}

/**
 * Render tabs as pills, with counts if known, and the selected panel.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function CountTabs<Tab extends string>(properties: {
  children: ReactNode
  onChange: (tab: Tab) => undefined
  selected: Tab
  tabs: ReadonlyArray<CountTab<Tab>>
}): ReactNode {
  const { children, onChange, selected, tabs } = properties
  const { locale } = useT()

  return (
    <Headless.TabGroup
      onChange={function (index) {
        const tab = tabs[index]
        if (tab) onChange(tab.tab)
      }}
      selectedIndex={tabs.findIndex((d) => d.tab === selected)}
    >
      {/* Scrolls sideways on phones; padding makes room for focus rings. */}
      <Headless.TabList className="-m-1 flex gap-2 p-1 max-sm:overflow-x-auto sm:flex-wrap">
        {tabs.map(function (tab) {
          return (
            <Headless.Tab
              aria-label={
                tab.countLabel === undefined
                  ? tab.labelPlain
                  : formatList([tab.labelPlain, tab.countLabel], locale, {
                      style: 'short',
                      type: 'unit',
                    })
              }
              className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-stone-mid px-4 py-1.5 text-sm font-medium text-ink outline-offset-2 transition-colors data-hover:border-charcoal data-selected:border-ink data-selected:bg-ink data-selected:text-cotton dark:border-neutral-700 dark:text-white dark:data-hover:border-neutral-400 dark:data-selected:border-white dark:data-selected:bg-white dark:data-selected:text-ink"
              key={tab.tab}
            >
              {tab.icon ? <tab.icon aria-hidden="true" className="-ml-1 size-3.5" /> : undefined}
              <span>{tab.label}</span>
              {tab.count === undefined ? undefined : (
                <span className="inline-flex min-w-6 justify-center rounded-full bg-stone-light px-2 py-0.5 text-xs/5 font-semibold tabular-nums text-ink group-data-selected:bg-white/20 group-data-selected:text-cotton dark:bg-white/10 dark:text-white dark:group-data-selected:bg-ink/10 dark:group-data-selected:text-ink">
                  {formatNumber(tab.count, locale)}
                </span>
              )}
            </Headless.Tab>
          )
        })}
      </Headless.TabList>

      <Headless.TabPanels>
        {tabs.map(function (tab) {
          return (
            <Headless.TabPanel
              className="rounded-md outline-offset-2 data-focus:outline-2 data-focus:outline-blue-600"
              key={tab.tab}
            >
              {tab.tab === selected ? children : undefined}
            </Headless.TabPanel>
          )
        })}
      </Headless.TabPanels>
    </Headless.TabGroup>
  )
}
