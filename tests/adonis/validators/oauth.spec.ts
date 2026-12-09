import { test } from '@japa/runner'
import { loginRequestValidator } from '#validators/oauth'
import { testEnv } from '../../env.ts'

const domain = testEnv.ATPROTO_HANDLE_DOMAIN

test.group('validators / oauth / loginRequestValidator', function () {
  for (const [identifier, expected] of [
    ['a', `a.${domain}`],
    ['a.b.com', 'a.b.com'],
    [' A.B.com ', 'a.b.com'],
    ['@a', `a.${domain}`],
    [`@a.${domain}`, `a.${domain}`],
    [`a@${domain}`, `a.${domain}`],
    [`@a@${domain}`, `a.${domain}`],
    [`A@${domain.toUpperCase()}`, `a.${domain}`],
    ['a@b.com', 'a@b.com'],
    ['A@B.com', 'a@b.com'],
    ['a.bluesky.social', 'a.bsky.social'],
  ]) {
    test(`should turn \`${identifier}\` into \`${expected}\``, async function ({ assert }) {
      const result = await loginRequestValidator.validate({ identifier, password: 'p' })

      assert.deepEqual(result, { identifier: expected, password: 'p' })
    })
  }

  test('should keep an email code', async function ({ assert }) {
    const result = await loginRequestValidator.validate({
      code: ' ABCDE-12345 ',
      identifier: 'a.b.com',
      password: 'p',
    })

    assert.deepEqual(result, { code: 'ABCDE-12345', identifier: 'a.b.com', password: 'p' })
  })

  for (const field of ['identifier', 'password']) {
    test(`should require \`${field}\``, async function ({ assert }) {
      const [error] = await loginRequestValidator.tryValidate({
        identifier: 'a.b.com',
        password: 'p',
        [field]: '',
      })

      assert.deepEqual(
        error?.messages.map(function (message: { field: string }) {
          return message.field
        }),
        [field]
      )
    })
  }
})
