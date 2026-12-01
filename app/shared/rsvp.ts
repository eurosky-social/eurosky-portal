/**
 * Known RSVP status.
 */
export type RsvpStatus = 'going' | 'interested' | 'notgoing'

/**
 * @param value
 *   RSVP status (example: `community.lexicon.calendar.rsvp#going`).
 * @returns
 *   Known status.
 */
export function toRsvpStatus(value: string | undefined): RsvpStatus | undefined {
  switch (value) {
    case 'community.lexicon.calendar.rsvp#going':
      return 'going'
    case 'community.lexicon.calendar.rsvp#interested':
      return 'interested'
    case 'community.lexicon.calendar.rsvp#notgoing':
      return 'notgoing'
    default:
      return
  }
}
