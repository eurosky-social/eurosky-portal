/**
 * TODO: Update this component to use your client-side framework's link
 * component. We've provided examples of how to do this for Next.js, Remix, and
 * Inertia.js in the Catalyst documentation:
 *
 * https://catalyst.tailwindui.com/docs#client-side-router-integration
 */

import * as Headless from '@headlessui/react'
import { Link as InertiaLink, type LinkProps } from '@adonisjs/inertia/react'
import { shouldIntercept } from '@inertiajs/core'
import React, { forwardRef } from 'react'

/**
 * `Link` that goes back when possible, meaning scroll position and
 * pagination are restored, and falls back to a normal link otherwise.
 */
export const BackLink = forwardRef(function BackLink(
  props: LinkProps,
  ref: React.ForwardedRef<HTMLAnchorElement>
) {
  return (
    <Link
      {...props}
      onClick={(event) => {
        const link = event.currentTarget
        if (!(link instanceof HTMLAnchorElement) || !shouldIntercept(event.nativeEvent)) return
        const entries = window.navigation?.entries() ?? []
        const index = window.navigation?.currentEntry?.index ?? 0
        const previous = entries[index - 1]?.url
        if (!previous || new URL(previous).pathname !== link.pathname) return
        event.preventDefault()
        window.history.back()
      }}
      ref={ref}
    />
  )
})

export const Link = forwardRef(function Link(
  props: LinkProps,
  ref: React.ForwardedRef<HTMLAnchorElement>
) {
  return (
    <Headless.DataInteractive>
      <InertiaLink {...props} ref={ref} />
    </Headless.DataInteractive>
  )
})
