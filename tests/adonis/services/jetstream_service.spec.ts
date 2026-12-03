import cache from '@adonisjs/cache/services/main'
import app from '@adonisjs/core/services/app'
import testUtils from '@adonisjs/core/services/test_utils'
import type { JetstreamEvent } from '@atcute/jetstream'
import type { DidString } from '@atproto/lex'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import Account from '#models/account'
import ActivityRecord from '#models/activity_record'
import IdentityService from '#services/identity_service'
import { JetstreamService } from '#services/jetstream_service'
import { FakeJetstream } from '../../jetstream.ts'
import { setEnv, signIn, waitFor } from '../helpers.ts'

const cid = 'bafyreib3jqxvjfapyy5pw4sqbhcvhlmpapvbpxpbne6bqzfihfrkptj3l4'
const other = 'did:plc:aaaaaaaaaaaaaaaaaaaaaaaa'
const post = { $type: 'app.bsky.feed.post', createdAt: '2026-01-01T00:00:00.000Z', text: 'a' }
const time = '2026-01-01T00:00:00.000Z'

let jetstream: FakeJetstream
let service: JetstreamService

test.group('services / jetstream', function (group) {
  group.setup(async function () {
    jetstream = await FakeJetstream.start()
    const restore = setEnv('JETSTREAM_URL', jetstream.url)

    return async function () {
      restore()
      await jetstream.close()
    }
  })

  group.each.setup(function () {
    service = new JetstreamService()
    return testUtils.db().wrapInGlobalTransaction()
  })

  group.each.teardown(async function () {
    service.stop()
    await cache.delete({ key: 'jetstream:cursor' })
  })

  test('should watch DIDs', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)

    assert.deepEqual(jetstream.connections.at(-1)?.options?.wantedDids, [did])
  })

  test('should update who it watches', async function ({ assert }) {
    const { did } = await signIn()
    const connections = jetstream.connections.length
    await watch(did)
    service.addDid(other)
    await jetstream.waitForDids((dids) => dids.includes(other))
    service.removeDid(other)
    await jetstream.waitForDids((dids) => !dids.includes(other))

    // Updated, not reconnected.
    assert.equal(jetstream.connections.length, connections + 1)
  })

  test('should store created records', async function () {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))

    await waitFor(async () => (await count(did)) === 1)
  })

  test('should remove deleted records', async function () {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)
    jetstream.send(commit(did, { operation: 'delete' }))

    await waitFor(async () => (await count(did)) === 0)
  })

  test('should remove records that no longer match their lexicon', async function () {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)
    jetstream.send(commit(did, { cid, operation: 'update', record: { ...post, text: 1 } }))

    await waitFor(async () => (await count(did)) === 0)
  })

  test('should ignore records of others', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(commit(other, { cid, operation: 'create', record: post }))
    // Events are handled in order.
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)

    assert.lengthOf(await ActivityRecord.query().where('did', other), 0)
  })

  test('should forget deleted accounts, with their activity', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)
    jetstream.send(account(did, 'deleted'))
    await waitFor(async () => (await Account.find(did)) === null)

    assert.equal(await count(did), 0)
  })

  test('should stop watching accounts forgotten elsewhere', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)
    service.addDid(other)
    await jetstream.waitForDids((dids) => dids.includes(other))
    await Account.query().where('did', did).delete()
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await jetstream.waitForDids((dids) => !dids.includes(did))

    assert.equal(await count(did), 0)
  })

  test('should stop watching deactivated accounts, but keep them', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)
    service.addDid(other)
    await jetstream.waitForDids((dids) => dids.includes(other))
    jetstream.send(account(did, 'deactivated'))
    await jetstream.waitForDids((dids) => !dids.includes(did))

    assert.isNotNull(await Account.find(did))
  })

  test('should forget accounts that moved to another PDS', async function () {
    const { did } = await signIn()
    const identity = await app.container.make(IdentityService)
    const pdsOrigins = identity.pdsOrigins
    await watch(did)
    // As if the account moved to another PDS.
    identity.pdsOrigins = new Set()

    try {
      jetstream.send(identityEvent(did))
      await waitFor(async () => (await Account.find(did)) === null)
    } finally {
      identity.pdsOrigins = pdsOrigins
    }
  })

  test('should keep accounts that stay on our PDS', async function ({ assert }) {
    const { did } = await signIn()
    await watch(did)
    jetstream.send(identityEvent(did))
    // Events are handled in order.
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)

    assert.isNotNull(await Account.find(did))
  })

  test('should continue from where it was', async function ({ assert }) {
    const { did } = await signIn()
    await Account.updateOrCreate({ did }, { lastActiveAt: DateTime.now() })
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }, 1234))
    await waitFor(async () => (await count(did)) === 1)
    // Saves the cursor.
    service.stop()
    await waitFor(async () => (await cache.get({ key: 'jetstream:cursor' })) === 1234)

    const connections = jetstream.connections.length
    service = new JetstreamService()
    await service.start()
    await waitFor(() => jetstream.connections.length > connections)

    assert.equal(jetstream.connections.at(-1)?.cursor, 1234)
  })

  test('should stop watching dormant accounts, and drop their activity', async function ({
    assert,
  }) {
    const { did } = await signIn()
    await Account.updateOrCreate(
      { did },
      { lastActiveAt: DateTime.now().minus({ years: 1 }), lastActivitySyncAt: DateTime.now() }
    )
    await watch(did)
    jetstream.send(commit(did, { cid, operation: 'create', record: post }))
    await waitFor(async () => (await count(did)) === 1)
    // Sweeps right away.
    await service.start()

    await waitFor(async () => (await count(did)) === 0)
    const account = await Account.findOrFail(did)

    assert.isNull(account.lastActivitySyncAt)
  })
})

/**
 * Watch a DID and wait until the fake Jetstream knows.
 *
 * @param did
 *   DID.
 * @returns
 *   Promise that resolves when watching.
 */
async function watch(did: DidString): Promise<undefined> {
  service.addDid(did)
  await jetstream.waitForDids((dids) => dids.includes(did))
}

/**
 * Count stored activity of someone.
 *
 * @param did
 *   DID.
 * @returns
 *   Promise that resolves to the number of rows.
 */
async function count(did: DidString): Promise<number> {
  const result = await ActivityRecord.query().where('did', did)
  return result.length
}

/**
 * Create a commit event for a post.
 *
 * @param did
 *   DID.
 * @param fields
 *   Fields of the commit.
 * @param timeUs
 *   Time (default: now).
 * @returns
 *   Event.
 */
function commit(
  did: DidString,
  fields:
    | { cid: string; operation: 'create' | 'update'; record: Record<string, unknown> }
    | { operation: 'delete' },
  timeUs = Date.now() * 1000
): JetstreamEvent {
  return {
    commit: { collection: 'app.bsky.feed.post', rev: '3n3mhg45yfi2k', rkey: 'a', ...fields },
    did,
    kind: 'commit',
    time_us: timeUs,
  } as JetstreamEvent
}

/**
 * Create an account event for an account that is no longer active.
 *
 * @param did
 *   DID.
 * @param status
 *   Status.
 * @returns
 *   Event.
 */
function account(did: DidString, status: string): JetstreamEvent {
  return {
    account: { active: false, did, seq: 1, status, time },
    did,
    kind: 'account',
    time_us: Date.now() * 1000,
  } as JetstreamEvent
}

/**
 * Create an identity event.
 *
 * @param did
 *   DID.
 * @returns
 *   Event.
 */
function identityEvent(did: DidString): JetstreamEvent {
  return {
    did,
    identity: { did, seq: 1, time },
    kind: 'identity',
    time_us: Date.now() * 1000,
  } as JetstreamEvent
}
