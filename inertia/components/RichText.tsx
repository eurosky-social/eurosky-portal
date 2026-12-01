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
   * Rich text.
   */
  text: AppBskyFeedPostDetail['text']
}

export function RichText(properties: Properties) {
  const { className, text } = properties
  const root: Root = { type: 'root', children: text }

  return (
    <div className={clsx('whitespace-pre-wrap', className)}>
      {toJsxRuntime(root, { Fragment, components, jsxs, jsx, passNode: true })}
    </div>
  )
}
