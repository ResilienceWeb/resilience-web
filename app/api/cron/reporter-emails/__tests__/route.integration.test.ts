import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { createListing, createWeb } from '../../../../../test/factories'
import { request } from '../../../../../test/http'
import { POST } from '../route'

const SECRET = 'test-cron-secret'
const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS)

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/cron/reporter-emails', () => {
  it('refuses a caller without the secret', async () => {
    const response = await POST(
      request('/api/cron/reporter-emails', { method: 'POST' }),
    )
    expect(response.status).toBe(401)
  })

  it("clears reporters' emails 90 days after the report closed, and keeps the report", async () => {
    const web = await createWeb()
    const listing = await createListing(web.id)
    const report = (closedAt: Date | null) =>
      prisma.listingReport.create({
        data: {
          webId: web.id,
          listingId: listing.id,
          reason: 'WRONG',
          details: 'Old address',
          reporterEmail: 'reporter@example.org',
          status: closedAt ? 'RESOLVED' : 'OPEN',
          closedAt,
          createdAt: daysAgo(200),
        },
      })
    const longClosed = await report(daysAgo(91))
    const recentlyClosed = await report(daysAgo(89))
    const stillOpen = await report(null)

    await POST(
      request('/api/cron/reporter-emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${SECRET}` },
      }),
    )

    const emailOf = (id: number) =>
      prisma.listingReport.findUniqueOrThrow({ where: { id } })
    expect(await emailOf(longClosed.id)).toMatchObject({
      reporterEmail: null,
      details: 'Old address',
      status: 'RESOLVED',
    })
    expect(await emailOf(recentlyClosed.id)).toMatchObject({
      reporterEmail: 'reporter@example.org',
    })
    expect(await emailOf(stillOpen.id)).toMatchObject({
      reporterEmail: 'reporter@example.org',
    })
  })
})
