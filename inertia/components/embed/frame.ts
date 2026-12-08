/**
 * Classes of the frame shared by embeds (images, videos, link cards,
 * quoted posts): rounded, a faint outline (as other images), at most 28rem
 * wide.
 */
export const frame =
  'max-w-[min(100%,28rem)] overflow-hidden rounded-lg outline -outline-offset-1 outline-black/10 dark:outline-white/10'

/**
 * Classes of a frame that links: a stronger outline on hover.
 */
export const frameLink = 'transition-colors hover:outline-black/20 dark:hover:outline-white/20'
