import clsx from 'clsx'
import type { Root } from 'hast'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { AppBskyFeedPostDetail } from '#transformers/activity_transformer'
import * as components from './RichTextComponents'

/**
 * Properties.
 */
interface Properties {
  /**
   * Class name.
   */
  className: string

  /**
   * Language, if known.
   */
  lang?: string | undefined

  /**
   * Rich text.
   */
  text: AppBskyFeedPostDetail['text']
}

export function RichText(properties: Properties) {
  const { className, lang, text } = properties
  const root: Root = { type: 'root', children: text }

  return (
    <div className={clsx('whitespace-pre-wrap', className)} lang={lang}>
      {toJsxRuntime(root, { Fragment, components, jsxs, jsx, passNode: true })}
    </div>
  )
}
