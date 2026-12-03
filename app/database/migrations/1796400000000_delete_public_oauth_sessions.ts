import { BaseSchema } from '@adonisjs/lucid/schema'

/**
 * Delete OAuth sessions made while the portal was a public client
 * instead of a confidential client (`private_key_jwt`).
 */
export default class extends BaseSchema {
  protected tableName = 'oauth_sessions'

  override async up() {
    this.defer(async (db) => {
      await db
        .from(this.tableName)
        .whereRaw(`json_extract(value, '$.authMethod.method') = 'none'`)
        .delete()
    })
  }

  override async down() {}
}
