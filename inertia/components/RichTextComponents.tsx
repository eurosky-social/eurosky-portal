import type { ExtraProps } from 'hast-util-to-jsx-runtime'
import { toString } from 'hast-util-to-string'
import { toShortUrl, toUrlLabel } from '#shared/url'
import { BlobImage } from '~/components/BlobImage'
import { useLinks } from '~/utils/links'
import { useLaunchUrl } from '~/utils/use_launcher'

type ImageProperties = React.JSX.IntrinsicElements['img'] & ExtraProps

export function a(properties: React.JSX.IntrinsicElements['a'] & ExtraProps) {
  const { node, ...rest } = properties

  // Normalize URLs into `at://` URIs, and then use the preferred app to launch those.
  let children = rest.children
  let href = rest.href
  const url = useLaunchUrl(href)
  const links = useLinks()

  if (href && url) {
    const kind = node ? toUrlLabel(toString(node), href) : undefined
    if (kind === 'full') children = url
    else if (kind === 'short') children = toShortUrl(url)
    href = url
  }

  if (!links) return <span>{children}</span>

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
