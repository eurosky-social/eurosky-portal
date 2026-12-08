import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { Gallery } from '#utils/embed'
import { BlobImage } from '~/components/BlobImage'
import { frame } from '~/components/embed/frame'

/**
 * Render a gallery: images in a row, each at its own shape and the same
 * height (not capped in width), to scroll through.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function EmbedGallery({ embed }: { embed: Gallery }): ReactNode {
  return (
    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto" data-interactive="">
      {embed.images.map((image, key) => (
        <BlobImage
          alt={image.alt}
          blob={image.blob}
          className={clsx(frame, 'h-64 w-auto max-w-none! shrink-0 snap-start object-cover')}
          key={key}
          style={
            image.aspectRatio
              ? { aspectRatio: `${image.aspectRatio.width} / ${image.aspectRatio.height}` }
              : undefined
          }
        />
      ))}
    </div>
  )
}
