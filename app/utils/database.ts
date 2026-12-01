import db from '@adonisjs/lucid/services/db'
import type { LucidModel, ModelAttributes } from '@adonisjs/lucid/types/model'
import { DateTime } from 'luxon'

/**
 * Format a Luxon `DateTime` the same way Lucid formats `@column.dateTime()`
 * values when persisting them, so it can be compared against such a column
 * in a raw query condition.
 *
 * @param value
 *   Value to format.
 * @returns
 *   Value formatted like a stored `dateTime` column.
 */
export function toSqlDateTime(value: DateTime): string {
  return value.toFormat(db.connection().dialect.dateTimeFormat)
}

/**
 * Insert rows or update them.
 * In one statement (`INSERT … ON CONFLICT … DO UPDATE`).
 *
 * Only the given attributes are written,
 * plus `autoCreate` timestamps when inserting and `autoUpdate` ones always;
 * attributes given as `undefined` are cleared.
 * Values are prepared by their columns, as when Lucid saves a model.
 * Writes on the default connection, outside any transaction.
 *
 * @param model
 *   Model.
 * @param keys
 *   Attributes that identify a row (with a unique index).
 * @param rows
 *   Rows, all with the same attributes.
 * @returns
 *   Promise that resolves when stored.
 * @throws
 *   When rows have different attributes, or a column refuses a value (such as
 *   an invalid date).
 */
export async function upsert<Model extends LucidModel>(
  model: Model,
  keys: ReadonlyArray<keyof ModelAttributes<InstanceType<Model>> & string>,
  rows: ReadonlyArray<Partial<ModelAttributes<InstanceType<Model>>>>
): Promise<undefined> {
  const first = rows.at(0)
  if (!first) return

  // Missing attributes would be inserted as `NULL`.
  const names = Object.keys(first).sort().join(',')
  for (const row of rows) {
    if (Object.keys(row).sort().join(',') !== names) {
      throw new Error('Cannot upsert rows with different attributes')
    }
  }

  const instance = new model()
  const keyColumns = keys.map((key) => model.$getColumn(key)?.columnName ?? key)
  const keyNames = new Set<string>(keys)
  const merge = new Set<string>()
  const now = DateTime.now()
  const values = rows.map(function (row) {
    const result: Record<string, unknown> = {}

    for (const [name, column] of model.$columnsDefinitions) {
      const given = Object.hasOwn(row, name)
      const autoCreate = column.meta?.autoCreate === true
      const autoUpdate = column.meta?.autoUpdate === true
      if (!given && !autoCreate && !autoUpdate) continue

      const value: unknown = given ? Reflect.get(row, name) : now
      const prepared: unknown = column.prepare ? column.prepare(value, name, instance) : value
      result[column.columnName] = prepared ?? null

      if (!keyNames.has(name) && (given || autoUpdate)) merge.add(column.columnName)
    }

    return result
  })

  const query = db.insertQuery().table(model.table).multiInsert(values).onConflict(keyColumns)
  await (merge.size === 0 ? query.ignore() : query.merge([...merge]))
}
