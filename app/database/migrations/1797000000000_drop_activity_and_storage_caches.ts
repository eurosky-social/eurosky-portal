import { BaseSchema } from '@adonisjs/lucid/schema'
import { KnexQueueSchemaService } from '@adonisjs/queue/drivers/knex_adapter'

/**
 * Drop what mirrored repos of people:
 * the portal is now on the same host as the PDS and reads from it directly,
 * so there are no cached activities or files, no syncs, and no jobs.
 */
export default class extends BaseSchema {
  override async up() {
    this.schema.dropTable('activity_records')
    this.schema.dropTable('blobs')
    this.schema.alterTable('accounts', (table) => {
      table.dropColumn('last_activity_sync_at')
      table.dropColumn('last_storage_full_sync_at')
      table.dropColumn('last_storage_sync_at')
      table.dropColumn('last_storage_sync_rev')
    })

    this.defer(async (db) => {
      const schemaService = new KnexQueueSchemaService(db.getWriteClient())
      await schemaService.dropSchedulesTable()
      await schemaService.dropJobsTable()
    })
  }

  override async down() {
    this.schema.createTable('activity_records', (table) => {
      table.text('uri').notNullable().primary()
      table.text('did').notNullable().references('did').inTable('accounts').onDelete('CASCADE')
      table.text('collection').notNullable()
      table.text('rkey').notNullable()
      table.text('cid').notNullable()
      table.text('text').nullable()
      table.timestamp('created_at').nullable()
      table.timestamp('indexed_at').notNullable()
      table.text('status').nullable()

      table.index(['did', 'created_at'])
    })

    this.schema.createTable('blobs', (table) => {
      table.increments('id')
      table.text('category').notNullable()
      table.text('cid').notNullable()
      table.text('created_at').notNullable()
      table.text('creator').notNullable().references('did').inTable('accounts').onDelete('CASCADE')
      table.text('mime_type').nullable()
      table.integer('size').notNullable().defaultTo(0)
      table.unique(['cid', 'creator'])
      table.index(['creator', 'category', 'size', 'cid'])
    })

    this.schema.alterTable('accounts', (table) => {
      table.timestamp('last_activity_sync_at').nullable()
      table.timestamp('last_storage_full_sync_at').nullable()
      table.timestamp('last_storage_sync_at').nullable()
      table.text('last_storage_sync_rev').nullable()
    })

    this.defer(async (db) => {
      const schemaService = new KnexQueueSchemaService(db.getWriteClient())
      await schemaService.createJobsTable()
      await schemaService.createSchedulesTable()
    })
  }
}
