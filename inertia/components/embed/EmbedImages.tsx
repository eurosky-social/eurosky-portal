import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { Images } from '#utils/embed'
import { BlobImage } from '~/components/BlobImage'
import { frame } from '~/components/embed/frame'
import { toMediaStyle } from '~/utils/media'

/**
 * Render images: one as it is, more in a grid of squares.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function EmbedImages({ embed }: { embed: Images }): ReactNode {
  const { images } = embed
  const [only] = images

  if (only && images.length === 1) {
    const style = toMediaStyle(only.aspectRatio)
    return (
      <BlobImage
        alt={only.alt}
        blob={only.blob}
        className={clsx(frame, style ? 'w-full object-cover' : 'max-h-64 object-contain')}
        style={style}
      />
    )
  }

  return (
    <div
      className={clsx(
        'grid max-w-[min(100%,28rem)] gap-2',
        images.length === 2 || images.length === 4 ? 'grid-cols-2' : 'grid-cols-3'
      )}
    >
      {images.map((image, key) => (
        <BlobImage
          alt={image.alt}
          blob={image.blob}
          className={clsx(frame, 'aspect-square w-full object-cover')}
          key={key}
        />
      ))}
    </div>
  )
}
