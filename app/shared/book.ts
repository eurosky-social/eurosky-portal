/**
 * Known status of a book in Bookhive.
 */
export type BookStatus = 'abandoned' | 'finished' | 'reading' | 'wantToRead'

/**
 * @param value
 *   Status (example: `buzz.bookhive.defs#finished`).
 * @returns
 *   Known status.
 */
export function toBookStatus(value: string | undefined): BookStatus | undefined {
  switch (value) {
    case 'buzz.bookhive.defs#abandoned':
      return 'abandoned'
    case 'buzz.bookhive.defs#finished':
      return 'finished'
    case 'buzz.bookhive.defs#reading':
      return 'reading'
    case 'buzz.bookhive.defs#wantToRead':
      return 'wantToRead'
    default:
      return
  }
}
