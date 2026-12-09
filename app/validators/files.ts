import vine from '@vinejs/vine'

export const filesQueryValidator = vine.create({
  /**
   * Cursor of the previous page.
   */
  after: vine.string().maxLength(512).optional(),
})
