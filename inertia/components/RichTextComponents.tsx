import { usePage } from '@inertiajs/react'
import type { ExtraProps } from 'hast-util-to-jsx-runtime'
import { toString } from 'hast-util-to-string'
import { useSyncExternalStore } from 'react'
import type { LauncherApp } from '#services/atstore_service'
import { toShortUrl, toUrlLabel } from '#shared/url'
import { BlobImage } from '~/components/BlobImage'
import { find, preferred, serverSnapshot, snapshot, subscribe, toUri } from '~/utils/apps'

type ImageProperties = React.JSX.IntrinsicElements['img'] & ExtraProps

export function a(properties: React.JSX.IntrinsicElements['a'] & ExtraProps) {
  const { node, ...rest } = properties

  const value = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const { props } = usePage<{ launcherApps?: Array<LauncherApp> }>()
  const favorites = (props.launcherApps ?? []).filter((app) => app.favorite).map((app) => app.atUri)

  // Normalize URLs into `at://` URIs, and then use the preferred app to launch those.
  let children = rest.children
  let href = rest.href
  const atUri = href ? toUri(href) : undefined
  const url = atUri ? preferred(find(atUri), value, favorites)?.[1] : undefined

  if (href && url) {
    const kind = node ? toUrlLabel(toString(node), href) : undefined
    if (kind === 'full') children = url
    else if (kind === 'short') children = toShortUrl(url)
    href = url
  }

  return (
    <a
      {...rest}
      children={children}
      className="underline decoration-ink/50 underline-offset-2 hover:decoration-ink dark:decoration-white/50 dark:hover:decoration-white"
      href={href}
      rel="noopener noreferrer"
      target="_blank"
    />
  )
}

export function img(properties: ImageProperties) {
  const { node, ...rest } = properties
  const data = node?.data ?? { position: {} }
  const { blobCid: cid, blobDid: did, blobPds: pds } = data

  return typeof cid === 'string' && typeof did === 'string' && typeof pds === 'string' ? (
    <BlobImage {...rest} blob={{ cid, did, pds }} className="rounded-lg object-cover" />
  ) : (
    <img {...rest} />
  )
}
