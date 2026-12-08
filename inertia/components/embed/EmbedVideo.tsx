import clsx from 'clsx'
import type { ReactNode } from 'react'
import type { Video } from '#utils/embed'
import { frame } from '~/components/embed/frame'
import { useT } from '~/lib/i18n'
import { toBlobPdsUrl, toVideoThumbnailUrl } from '~/utils/blob'
import { toMediaStyle } from '~/utils/media'

/**
 * Render a video, from the PDS of its author;
 * animations loop, muted, by themselves.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function EmbedVideo({ embed }: { embed: Video }): ReactNode {
  const { locale } = useT()
  const languages = new Intl.DisplayNames(locale, { type: 'language' })

  return (
    <video
      aria-label={embed.alt}
      autoPlay={embed.animated}
      className={clsx(frame, 'max-h-64 w-full bg-black')}
      controls
      // Captions are fetched with CORS, which needs the video to be too.
      crossOrigin={embed.captions.length > 0 ? 'anonymous' : undefined}
      data-interactive=""
      loop={embed.animated}
      muted={embed.animated}
      playsInline
      poster={toVideoThumbnailUrl(embed.blob)}
      // PDSes send whole files, so only load when played.
      preload={embed.animated ? 'auto' : 'none'}
      src={toBlobPdsUrl(embed.blob)}
      style={toMediaStyle(embed.aspectRatio)}
    >
      {embed.captions.map((caption) => (
        <track
          key={caption.blob.cid}
          kind="captions"
          label={toLanguageName(languages, caption.lang)}
          src={toBlobPdsUrl(caption.blob)}
          srcLang={caption.lang}
        />
      ))}
    </video>
  )
}

/**
 * @param languages
 *   Language names.
 * @param lang
 *   BCP 47 tag.
 * @returns
 *   Name, or the tag if invalid.
 */
function toLanguageName(languages: Intl.DisplayNames, lang: string): string {
  try {
    return languages.of(lang) ?? lang
  } catch {
    return lang
  }
}
