import { describe, expect, it } from 'vitest'
import { decideInactiveWebAction, type WebActivity } from '../inactiveWebs'

const now = new Date('2026-12-19T09:00:00Z')
const daysFromNow = (days: number) =>
  new Date(now.getTime() + days * 24 * 60 * 60 * 1000)

const web = (overrides: Partial<WebActivity> = {}): WebActivity => ({
  id: 1,
  slug: 'bristol',
  title: 'Bristol',
  listingCount: 2,
  teamEmails: ['owner@example.com'],
  lastActivityAt: new Date('2026-05-01T00:00:00Z'),
  deletionScheduledAt: null,
  deletionRemindedAt: null,
  ...overrides,
})

describe('decideInactiveWebAction', () => {
  it('schedules a web with few listings and no team activity for 6 months', () => {
    expect(decideInactiveWebAction(web(), now)).toBe('schedule')
  })

  it('leaves a web alone if its team was active in the last 6 months', () => {
    const active = web({ lastActivityAt: new Date('2026-07-01T00:00:00Z') })
    expect(decideInactiveWebAction(active, now)).toBeNull()
  })

  it('never schedules a web with 5 or more listings', () => {
    expect(decideInactiveWebAction(web({ listingCount: 5 }), now)).toBeNull()
  })

  it('skips an inactive web with nobody to warn', () => {
    expect(decideInactiveWebAction(web({ teamEmails: [] }), now)).toBe(
      'skip-no-team',
    )
  })

  it('cancels a scheduled deletion once the team is active again', () => {
    const scheduled = web({
      deletionScheduledAt: daysFromNow(20),
      lastActivityAt: daysFromNow(-1),
    })
    expect(decideInactiveWebAction(scheduled, now)).toBe('cancel')
  })

  it('reminds the team once, from 7 days before the deletion', () => {
    expect(
      decideInactiveWebAction(
        web({ deletionScheduledAt: daysFromNow(7) }),
        now,
      ),
    ).toBe('remind')
    expect(
      decideInactiveWebAction(
        web({ deletionScheduledAt: daysFromNow(8) }),
        now,
      ),
    ).toBeNull()
    expect(
      decideInactiveWebAction(
        web({
          deletionScheduledAt: daysFromNow(6),
          deletionRemindedAt: daysFromNow(-1),
        }),
        now,
      ),
    ).toBeNull()
  })

  it('still reminds the team when the run 7 days before was missed', () => {
    expect(
      decideInactiveWebAction(
        web({ deletionScheduledAt: daysFromNow(3) }),
        now,
      ),
    ).toBe('remind')
  })

  it('deletes the web once its deletion date has come', () => {
    expect(
      decideInactiveWebAction(web({ deletionScheduledAt: now }), now),
    ).toBe('delete')
  })

  it('still deletes a scheduled web whose team has since been removed', () => {
    const orphaned = web({
      teamEmails: [],
      deletionScheduledAt: daysFromNow(-1),
    })
    expect(decideInactiveWebAction(orphaned, now)).toBe('delete')
  })
})
