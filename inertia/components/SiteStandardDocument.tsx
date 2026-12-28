import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import { Fragment, jsx, jsxs } from 'react/jsx-runtime'
import type { ReactNode } from 'react'
import type { DocumentSite } from '#services/publication_service'
import type { SiteStandardDocumentDetail } from '#transformers/activity_transformer'
import { BlobImage } from '~/components/BlobImage'
import { MarkdownContent } from '~/components/MarkdownContent'
import { NewTab } from '~/components/NewTab'
import { Avatar } from '~/lib/avatar'
import { Badge } from '~/lib/badge'
import { Button } from '~/lib/button'
import { useT } from '~/lib/i18n'
import { LocalDate } from '~/lib/local-date'
import { parseDate } from '~/utils/date'
import { formatList } from '~/utils/list'
import { useHighlight } from '~/utils/use_highlight'
import * as components from './RichTextComponents'

interface Properties {
  /**
   * Activity.
   */
  activity: SiteStandardDocumentDetail

  /**
   * Where the document lives, if known.
   */
  site?: DocumentSite | undefined
}

/**
 * Render where a document lives,
 * followed by the document as an article.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function SiteStandardDocument({ activity, site }: Properties): ReactNode {
  const { locale, t, tPlain } = useT()
  const structuredContent = useHighlight(activity.content)
  const byline: Array<ReactNode> = []

  if (activity.contributors && activity.contributors.length > 0) {
    byline.push(
      t('activity.article.by', {
        contributors: formatList(
          activity.contributors.map((contributor) => {
            const name = contributor.displayName ?? contributor.did
            return contributor.role ? `${name} (${contributor.role})` : name
          }),
          locale
        ),
      })
    )
  }

  if (parseDate(activity.publishedAt)) {
    byline.push(
      t('activity.article.published', { date: <LocalDate value={activity.publishedAt} /> })
    )
  }

  if (parseDate(activity.updatedAt)) {
    byline.push(t('activity.article.updated', { date: <LocalDate value={activity.updatedAt} /> }))
  }

  return (
    <>
      {site ? <DocumentSource site={site} /> : undefined}
      <article className="mx-auto max-w-2xl space-y-10">
        <header className="space-y-4">
          {activity.coverImage ? (
            <BlobImage
              alt=""
              blob={activity.coverImage}
              className="mb-8 max-h-96 w-full rounded-xl object-cover outline outline-black/10 dark:outline-white/10"
            />
          ) : undefined}
          <h1 className="text-3xl/tight font-bold tracking-tight text-balance text-ink sm:text-4xl/tight dark:text-white">
            {activity.title}
          </h1>
          {activity.description ? (
            <p className="text-xl/8 text-pretty text-neutral-500 dark:text-neutral-400">
              {activity.description}
            </p>
          ) : undefined}
          {byline.length > 0 ? (
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              {byline.map((item, index) => (
                <Fragment key={index}>
                  {index ? <span aria-hidden="true"> · </span> : undefined}
                  {item}
                </Fragment>
              ))}
            </p>
          ) : undefined}
          {activity.tags && activity.tags.length > 0 ? (
            <ul aria-label={tPlain('activity.article.tags')} className="flex flex-wrap gap-2">
              {activity.tags.map((tag) => (
                <li key={tag}>
                  <Badge>{tag}</Badge>
                </li>
              ))}
            </ul>
          ) : undefined}
        </header>
        <div className="article-body markdown-document text-neutral-900 dark:text-white">
          {structuredContent ? (
            toJsxRuntime(structuredContent, {
              Fragment,
              components,
              jsxs,
              jsx,
              passNode: true,
            })
          ) : (
            <MarkdownContent value={activity.textContent} />
          )}
        </div>
      </article>
    </>
  )
}

/**
 * Render where a document comes from:
 * its publication (or site), the app hosting it,
 * and a link to read it there.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function DocumentSource({ site }: { site: DocumentSite }): ReactNode {
  const { t, tPlain } = useT()
  const { app, documentUrl, publication } = site
  const host = new URL(site.url).host

  return (
    <aside
      aria-label={tPlain('activity.article.source')}
      className="mb-6 flex flex-col gap-4 border-b border-neutral-950/5 pb-6 sm:flex-row sm:items-center dark:border-white/5"
    >
      <div className="flex min-w-0 grow items-center gap-3">
        {publication?.icon ? (
          <BlobImage
            alt=""
            blob={publication.icon}
            className="size-12 shrink-0 rounded-lg object-cover"
          />
        ) : app?.iconUrl ? (
          <Avatar className="size-12 shrink-0" square src={app.iconUrl} />
        ) : undefined}
        <div className="min-w-0">
          <p className="truncate font-semibold text-neutral-950 dark:text-white">
            {publication?.name ?? host}
          </p>
          {app || publication ? (
            <p className="truncate text-sm text-neutral-500 dark:text-neutral-400">
              {publication ? host : undefined}
              {publication && app ? ' · ' : undefined}
              {app ? <span lang="en">{app.name}</span> : undefined}
            </p>
          ) : undefined}
        </div>
      </div>
      {documentUrl ? (
        <Button
          as="a"
          className="shrink-0 self-start sm:self-auto"
          href={documentUrl}
          outline
          rel="noreferrer"
          target="_blank"
        >
          <span>
            {t('activity.article.readOn', {
              name: app ? <span lang="en">{app.name}</span> : host,
            })}
          </span>
          <NewTab icon={false} />
        </Button>
      ) : undefined}
    </aside>
  )
}
