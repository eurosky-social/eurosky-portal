import type { ReactNode } from 'react'
import type { BuzzBookhiveBookDetail } from '#transformers/activity_transformer'
import { BlobImage } from '~/components/BlobImage'
import { CalendarDay, CalendarRow } from '~/components/CalendarRow'
import { Rating } from '~/components/Rating'
import { RichText } from '~/components/RichText'
import { Heading } from '~/lib/heading'
import { useT } from '~/lib/i18n'
import { Text } from '~/lib/text'
import { formatList } from '~/utils/list'
import { parseDate } from '~/utils/date'

/**
 * Render a book in someone’s Bookhive library.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
export function BookhiveBook({ book }: { book: BuzzBookhiveBookDetail }): ReactNode {
  const { locale, t } = useT()
  const startedAt = parseDate(book.startedAt)
  const finishedAt = parseDate(book.finishedAt)

  return (
    <>
      <p className="text-sm text-neutral-900 dark:text-white">
        {t(`activity.item.book.${book.status ?? 'other'}`)}
      </p>
      <div className="grid gap-8 sm:grid-cols-[12rem_1fr]">
        <div className="space-y-4">
          {book.cover ? (
            <BlobImage
              alt=""
              blob={book.cover}
              className="w-40 rounded-lg outline outline-black/10 sm:w-full dark:outline-white/10"
            />
          ) : undefined}
          <div>
            <Heading level={2}>{book.title}</Heading>
            <Text className="mt-1">{formatList(book.authors, locale)}</Text>
          </div>
        </div>
        <div className="space-y-4">
          {startedAt || finishedAt ? (
            <ul className="space-y-3">
              {startedAt ? (
                <ReadingDate date={startedAt} label={t('activity.book.started')} />
              ) : undefined}
              {finishedAt ? (
                <ReadingDate date={finishedAt} label={t('activity.book.finished')} />
              ) : undefined}
            </ul>
          ) : undefined}
          {book.stars ? <Rating value={book.stars / 2} /> : undefined}
          {book.review ? (
            <RichText
              className="text-lg/[1.7] text-neutral-500 dark:text-neutral-400"
              text={book.review}
            />
          ) : undefined}
        </div>
      </div>
    </>
  )
}

/**
 * Render when someone started or finished a book.
 *
 * @param properties
 *   Properties.
 * @returns
 *   Element.
 */
function ReadingDate({ date, label }: { date: Date; label: ReactNode }): ReactNode {
  const { locale } = useT()

  return (
    <CalendarRow icon={<CalendarDay date={date} />}>
      <time className="block font-medium" dateTime={date.toISOString()}>
        {new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(date)}
      </time>
      {label}
    </CalendarRow>
  )
}
