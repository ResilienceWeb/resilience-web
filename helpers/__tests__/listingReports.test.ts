import { describe, expect, it } from 'vitest'
import {
  reportRecipients,
  reportSchema,
  shouldTellReporter,
} from '../listingReports'

const team = ['owner@example.com', 'editor@example.com']

describe('who hears about a report', () => {
  it("goes to the web's team alone for an ordinary report", () => {
    expect(
      reportRecipients({
        reason: 'WRONG',
        teamEmails: team,
        deletionScheduled: false,
      }),
    ).toEqual({ team, platform: false })
  })

  it.each(['REMOVAL_REQUEST', 'INAPPROPRIATE'] as const)(
    'also goes to the platform team for %s',
    (reason) => {
      expect(
        reportRecipients({
          reason,
          teamEmails: team,
          deletionScheduled: false,
        }),
      ).toEqual({ team, platform: true })
    },
  )

  it('goes to the platform team when the web has nobody to tell', () => {
    expect(
      reportRecipients({
        reason: 'WRONG',
        teamEmails: [],
        deletionScheduled: false,
      }),
    ).toEqual({ team: [], platform: true })
  })

  it('goes only to the platform team when the web is due to be deleted', () => {
    expect(
      reportRecipients({
        reason: 'WRONG',
        teamEmails: team,
        deletionScheduled: true,
      }),
    ).toEqual({ team: [], platform: true })
  })
})

describe('a report form', () => {
  it('needs details only for "Something else"', () => {
    expect(
      reportSchema.safeParse({ reason: 'NO_LONGER_RUNNING' }).success,
    ).toBe(true)
    expect(reportSchema.safeParse({ reason: 'OTHER' }).success).toBe(false)
    expect(
      reportSchema.safeParse({ reason: 'OTHER', details: 'Wrong photo' })
        .success,
    ).toBe(true)
  })

  it('needs an email only for a removal request', () => {
    expect(reportSchema.safeParse({ reason: 'REMOVAL_REQUEST' }).success).toBe(
      false,
    )
    expect(
      reportSchema.safeParse({
        reason: 'REMOVAL_REQUEST',
        email: 'me@example.org',
      }).success,
    ).toBe(true)
  })

  it('refuses an unknown reason and a malformed email', () => {
    expect(reportSchema.safeParse({ reason: 'SPAM' }).success).toBe(false)
    expect(
      reportSchema.safeParse({ reason: 'WRONG', email: 'not-an-email' })
        .success,
    ).toBe(false)
  })
})

describe('telling the reporter a report was closed', () => {
  const reporterEmail = 'reporter@example.org'

  it('tells them when it was resolved', () => {
    expect(
      shouldTellReporter({
        status: 'RESOLVED',
        reporterEmail,
        closingNote: null,
      }),
    ).toBe(true)
  })

  it('tells them about a dismissal only if the team wrote a note', () => {
    expect(
      shouldTellReporter({
        status: 'DISMISSED',
        reporterEmail,
        closingNote: null,
      }),
    ).toBe(false)
    expect(
      shouldTellReporter({
        status: 'DISMISSED',
        reporterEmail,
        closingNote: 'Still running',
      }),
    ).toBe(true)
  })

  it('has no one to tell without an email', () => {
    expect(
      shouldTellReporter({
        status: 'RESOLVED',
        reporterEmail: null,
        closingNote: 'Done',
      }),
    ).toBe(false)
  })
})
