import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDate, formatShortDate, parseDate } from '../../../inertia/utils/date.ts'

const date = new Date(Date.UTC(2026, 0, 1, 13, 5))
test('formatDate', function () {
  test('should format in `TZ` (`UTC` in `tests/env.ts`)', function () {
    const result = formatDate(date, 'en')

    assert.equal(result, 'Jan 1, 2026, 1:05 PM')
  })

  test('should localize', function () {
    const result = formatDate(date, 'nl')

    assert.equal(result, '1 jan 2026, 13:05')
  })
})

test('formatShortDate', function () {
  test('should format the time today', function () {
    const result = formatShortDate(date, 'nl', new Date(Date.UTC(2026, 0, 1, 20)))

    assert.equal(result, '13:05')
  })

  test('should format the day and month this year', function () {
    const result = formatShortDate(date, 'nl', new Date(Date.UTC(2026, 5, 1)))

    assert.equal(result, '1 jan')
  })

  test('should format the year in other years', function () {
    const result = formatShortDate(date, 'en', new Date(Date.UTC(2027, 0, 1)))

    assert.equal(result, 'Jan 1, 2026')
  })

  test('should use a time zone', function () {
    const result = formatShortDate(
      date,
      'en',
      new Date(Date.UTC(2026, 0, 1, 20)),
      'Pacific/Kiritimati'
    )

    assert.equal(result, '3:05 AM')
  })
})

test('parseDate', function () {
  test('should parse', function () {
    const result = parseDate('2026-01-01T00:00:00Z')?.getTime()

    assert.equal(result, Date.UTC(2026, 0, 1))
  })

  for (const value of [undefined, null, '', 'a']) {
    test(`should not parse \`${value}\``, function () {
      const result = parseDate(value)

      assert.equal(result, undefined)
    })
  }
})
