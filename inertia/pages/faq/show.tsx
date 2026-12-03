import { Head } from '@inertiajs/react'
import type { Nodes } from 'hast'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { Jsonify } from '#shared/json'
import { PageHeader } from '~/components/PageHeader'
import type { InertiaProps } from '~/types'
import { Details } from '~/lib/details'
import { useT } from '~/lib/i18n'

export default function Faq(
  props: InertiaProps<{ faq: Array<{ answer: Jsonify<Nodes>; question: string }> }>
) {
  const { tPlain, t } = useT()

  return (
    <div className="flex flex-col gap-6">
      <Head title={tPlain('faq.title')} />
      <PageHeader title={t('faq.title')} />
      <div className="flex flex-col gap-4">
        {props.faq.map((entry, idx) => (
          <Details className="faq" key={idx} summary={entry.question}>
            <div className="markdown-document leading-relaxed text-charcoal dark:text-neutral-400">
              {toJsxRuntime(entry.answer, { Fragment, jsx, jsxs })}
            </div>
          </Details>
        ))}
      </div>
    </div>
  )
}
