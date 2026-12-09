import vine from '@vinejs/vine'
import { activityTabs } from '#shared/activity'
import { supportedCollections } from '#utils/activity'

export const activityQueryValidator = vine.create({
  /**
   * Cursor of the previous page.
   */
  after: vine.string().maxLength(2048).optional(),

  /**
   * Tab.
   */
  kind: vine.enum(activityTabs).optional(),
})

export const activityDetailValidator = vine.create({
  params: vine.object({
    /**
     * Collection.
     */
    collection: vine.enum(supportedCollections),

    /**
     * Record key.
     */
    rkey: vine
      .string()
      .regex(/^[a-zA-Z0-9._:~-]{1,512}$/)
      .notIn(['.', '..']),
  }),
})
