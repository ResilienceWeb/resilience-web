import { describe, expect, it } from 'vitest'
import { formatOpeningHours } from '../openingHours'

describe('formatOpeningHours', () => {
  it.each([
    ['24/7', ['Open 24 hours']],
    ['09:00-17:00', ['Every day: 9am–5pm']],
    [
      'Mo 15:00-18:00; Tu off; We, Fr 09:00-17:00',
      ['Mon: 3pm–6pm', 'Tue: closed', 'Wed, Fri: 9am–5pm'],
    ],
    [
      'Mo-Fr 09:30-12:00,13:00-19:00; PH off',
      ['Mon–Fri: 9:30am–12pm, 1pm–7pm', 'Public holidays: closed'],
    ],
    ['Sa 18:00-24:00', ['Sat: 6pm–midnight']],
  ])('makes %s readable', (value, lines) => {
    expect(formatOpeningHours(value)).toEqual(lines)
  })

  it.each([
    'Mo-Su 09:00-18:00; Dec 25 off',
    'sunrise-sunset',
    'Apr-Sep Mo-Fr 09:00-17:00',
    'Mo-Fr 09:00+',
    'by appointment',
    '',
  ])('gives up on "%s" rather than show part of it', (value) => {
    expect(formatOpeningHours(value)).toBeNull()
  })
})
