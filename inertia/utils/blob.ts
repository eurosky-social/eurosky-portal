import type { BlobLocator } from '#utils/blob'

/**
 * URL to blob on Bluesky CDN.
 *
 * @returns
 *   URL to blob.
 */
export function toBlobCdnUrl(blob: BlobLocator): string {
  return `https://cdn.bsky.app/img/feed_thumbnail/plain/${blob.did}/${blob.cid}@jpeg`
}

/**
 * URL to blob on the PDS that hosts it.
 *
 * @returns
 *   URL to blob.
 */
export function toBlobPdsUrl(blob: BlobLocator): string {
  const url = new URL('/xrpc/com.atproto.sync.getBlob', blob.pds)
  url.searchParams.set('cid', blob.cid)
  url.searchParams.set('did', blob.did)
  return url.toString()
}

/**
 * URL to the still of a video on the Bluesky video CDN;
 * only there for videos that Bluesky processed.
 *
 * @param blob
 *   Video.
 * @returns
 *   URL to image.
 */
export function toVideoThumbnailUrl(blob: BlobLocator): string {
  return `https://video.bsky.app/watch/${encodeURIComponent(blob.did)}/${blob.cid}/thumbnail.jpg`
}
