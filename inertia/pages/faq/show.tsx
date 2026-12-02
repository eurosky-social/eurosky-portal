import { ArrowDownIcon } from '@heroicons/react/24/solid'
import { Head } from '@inertiajs/react'
import type { Nodes } from 'hast'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { Jsonify } from '#shared/json'
import { PageHeader } from '~/components/PageHeader'
import type { InertiaProps } from '~/types'
import { useT } from '~/lib/i18n'

export default function Faq(
  props: InertiaProps<{ faq: Array<{ answer: Jsonify<Nodes>; question: string }> }>
) {
  const { tPlain, t } = useT()

  return (
    <>
      <Head title={tPlain('faq.title')} />
      <PageHeader className="mb-8" title={t('faq.title')} />
      {props.faq.map((entry, idx) => (
        <details
          key={idx}
          className="faq border border-stone-light dark:border-neutral-800 rounded-xl mb-4 overflow-hidden hover:border-charcoal dark:hover:border-neutral-600 transition-colors"
        >
          <summary className="flex items-center justify-between gap-4 relative font-semibold text-ink dark:text-white p-6 cursor-pointer hover:bg-stone-light dark:hover:bg-neutral-900 transition-colors">
            {entry.question}
            <ArrowDownIcon className="size-6 shrink-0 text-charcoal dark:text-neutral-400 transition-transform" />
          </summary>
          <div className="markdown-document text-grey-800 px-6 pt-4 pb-6 text-charcoal! dark:text-neutral-400! leading-relaxed border-stone-light dark:border-neutral-800 border-t">
            {toJsxRuntime(entry.answer, { Fragment, jsx, jsxs })}
          </div>
        </details>
      ))}
    </>
  )
}
