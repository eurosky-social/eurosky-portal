import { once } from 'node:events'
import { Worker } from 'node:worker_threads'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Account from '#models/account'
import ActivityRecord from '#models/activity_record'
import env from '#start/env'
import { upsert } from '#utils/database'

const did = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
const other = 'did:plc:bbbbbbbbbbbbbbbbbbbbbbbb'
const record = {
  cid: 'a',
  collection: 'app.bsky.feed.post',
  createdAt: DateTime.fromISO('2026-01-01T00:00:00Z'),
  did,
  indexedAt: DateTime.now(),
  rkey: 'b',
  text: 'c',
  uri: `at://${did}/app.bsky.feed.post/b`,
} as const

// No transaction around each test: the point is how writes interact.
test.group('utils / database / upsert', function (group) {
  group.each.teardown(async function () {
    await Account.query().where('did', did).delete()
  })

  test('should insert rows', async function ({ assert }) {
    await upsert(Account, ['did'], [{ did, handle: 'a.test' }])
    const account = await Account.findOrFail(did)

    assert.equal(account.handle, 'a.test')
    assert.isNotNull(account.createdAt)
    assert.isNotNull(account.updatedAt)
  })

  test('should only update given attributes', async function ({ assert }) {
    await upsert(Account, ['did'], [{ did, handle: 'a.test' }])
    const before = await Account.findOrFail(did)
    await upsert(Account, ['did'], [{ did, termsAcceptedAt: DateTime.now() }])
    const after = await Account.findOrFail(did)

    assert.equal(after.handle, 'a.test')
    assert.isNotNull(after.termsAcceptedAt)
    // Kept: only set when inserting.
    assert.equal(after.createdAt?.toISO(), before.createdAt?.toISO())
  })

  test('should clear attributes given as `undefined`', async function ({ assert }) {
    await upsert(Account, ['did'], [{ did }])
    await upsert(ActivityRecord, ['uri'], [record])
    await upsert(ActivityRecord, ['uri'], [{ ...record, createdAt: undefined }])
    const row = await ActivityRecord.findOrFail(record.uri)

    assert.isNull(row.createdAt)
  })

  test('should refuse rows with different attributes', async function ({ assert }) {
    await assert.rejects(function () {
      return upsert(Account, ['did'], [{ did, handle: 'a.test' }, { did: other }])
    }, /different attributes/)
  })

  test('should refuse invalid dates', async function ({ assert }) {
    await assert.rejects(function () {
      return upsert(Account, ['did'], [{ did, termsAcceptedAt: DateTime.invalid('a') }])
    })
    assert.isNull(await Account.find(did))
  })

  test('should wait while another process writes', async function ({ assert }) {
    await upsert(Account, ['did'], [{ did }])
    // Another process (here, a thread) holds the write lock for a moment.
    const worker = new Worker(
      `
        const { parentPort, workerData } = require('node:worker_threads')
        const Database = require('better-sqlite3')
        const database = new Database(workerData)
        database.exec('BEGIN IMMEDIATE')
        parentPort.postMessage('locked')
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
        database.exec('COMMIT')
        database.close()
      `,
      { eval: true, workerData: env.get('DATABASE_PATH') }
    )
    await once(worker, 'message')
    await upsert(ActivityRecord, ['uri'], [record])
    await once(worker, 'exit')

    assert.isNotNull(await ActivityRecord.find(record.uri))
  })
})
