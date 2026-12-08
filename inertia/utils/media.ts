import type { CSSProperties } from 'react'
import type { AspectRatio } from '#utils/embed'

/**
 * Max height of one image or video, in `rem`.
 */
const maxHeight = 16

/**
 * Max width of embeds, in `rem` (see `frame`).
 */
const maxWidth = 28

/**
 * Size one image or video as it is, but not taller than {@linkcode maxHeight}
 * nor wider than {@linkcode maxWidth} or its container.
 *
 * @param aspectRatio
 *   Aspect ratio, if known.
 * @returns
 *   Style, if `aspectRatio` is known.
 */
export function toMediaStyle(aspectRatio: AspectRatio | undefined): CSSProperties | undefined {
  if (!aspectRatio || !aspectRatio.width || !aspectRatio.height) return
  const ratio = aspectRatio.width / aspectRatio.height
  return {
    aspectRatio: `${aspectRatio.width} / ${aspectRatio.height}`,
    maxWidth: `min(100%, ${maxWidth}rem, ${(maxHeight * ratio).toFixed(3)}rem)`,
  }
}
