import { NoSymbolIcon } from '@heroicons/react/24/outline'
import type { BskyAppPost } from '#services/bsky_app_service'
import type { Embed } from '#utils/embed'
import { EmbedExternal } from '~/components/embed/EmbedExternal'
import { EmbedGallery } from '~/components/embed/EmbedGallery'
import { EmbedImages } from '~/components/embed/EmbedImages'
import { EmbedRecord } from '~/components/embed/EmbedRecord'
import { EmbedVideo } from '~/components/embed/EmbedVideo'
import { useT } from '~/lib/i18n'

export function Embed({
  embed,
  quotedPost,
}: {
  embed: Embed
  quotedPost?: BskyAppPost | undefined
}) {
  const { t } = useT()

  switch (embed.type) {
    case 'external':
      return <EmbedExternal embed={embed} />
    case 'gallery':
      return <EmbedGallery embed={embed} />
    case 'images':
      return <EmbedImages embed={embed} />
    case 'record':
      return <EmbedRecord embed={embed} quotedPost={quotedPost} />
    case 'video':
      return <EmbedVideo embed={embed} />
    default:
      return (
        <div className="flex items-center gap-3 rounded-lg border border-dashed border-neutral-300 p-4 text-neutral-500 dark:border-neutral-600 dark:text-neutral-400">
          <NoSymbolIcon aria-hidden="true" className="size-6 shrink-0" />
          <p className="text-sm">{t('activity.embed.notDisplayed')}</p>
        </div>
      )
  }
}
