import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { sendEmail } from '@helpers/email'
import {
  createListing,
  createListingEdit,
  createUser,
  createWeb,
} from '../../../../../test/factories'
import { request } from '../../../../../test/http'
import { POST } from '../route'

const SECRET = 'test-cron-secret'
const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS)

const sendDigest = async () => {
  const response = await POST(
    request('/api/cron/weekly-digest', {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}` },
    }),
  )
  return response.json()
}

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', SECRET)
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/cron/weekly-digest', () => {
  it('refuses a caller without the secret', async () => {
    const response = await POST(
      request('/api/cron/weekly-digest', { method: 'POST' }),
    )
    expect(response.status).toBe(401)
  })

  it('goes to info@ only, not to every site admin', async () => {
    await createUser({ role: 'admin' })

    await sendDigest()

    expect(sendEmail).toHaveBeenCalledTimes(1)
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'info@resilienceweb.org.uk' }),
    )
  })

  it("counts this week's new webs, listings, edits and accounts, but not older ones", async () => {
    const old = await createWeb({ slug: 'old' })
    await createListing(old.id)
    await createUser()
    await prisma.$executeRaw`UPDATE "Location" SET created_at = ${daysAgo(30)}`
    await prisma.$executeRaw`UPDATE listing_placements SET created_at = ${daysAgo(30)}`
    await prisma.$executeRaw`UPDATE users SET created_at = ${daysAgo(30)}`

    const web = await createWeb({ slug: 'new' })
    const listing = await createListing(web.id)
    await createListing(web.id, { pending: true })
    const user = await createUser()
    await createListingEdit(web.id, listing.id, user.id)

    expect(await sendDigest()).toMatchObject({
      stats: {
        newWebs: [{ slug: 'new' }],
        newListings: 1,
        suggestedEdits: 1,
        newUsers: 1,
        totals: { webs: 2, listings: 2, users: 2 },
      },
    })
  })

  it('leaves deleted webs out of the counts', async () => {
    await createWeb({ slug: 'gone', deletedAt: daysAgo(1) })

    expect(await sendDigest()).toMatchObject({
      stats: { newWebs: [], totals: { webs: 0 } },
    })
  })

  it('lists webs deleted for inactivity, but not ones an admin deleted by hand', async () => {
    await createWeb({ slug: 'auto', deletedAt: daysAgo(2) })
    await createWeb({ slug: 'manual', deletedAt: daysAgo(2) })
    await prisma.web.update({
      where: { slug: 'auto' },
      data: { deletionScheduledAt: daysAgo(2) },
    })

    expect(await sendDigest()).toMatchObject({
      inactive: { deleted: [{ slug: 'auto' }] },
    })
  })

  it('lists reports open for more than 14 days, across all webs', async () => {
    const bristol = await createWeb({ slug: 'bristol', title: 'Bristol' })
    const bath = await createWeb({ slug: 'bath', title: 'Bath' })
    const kitchen = await createListing(bristol.id, { title: 'Bike Kitchen' })
    const garden = await createListing(bath.id, { title: 'Community Garden' })
    const report = (
      webId: number,
      listingId: number,
      createdAt: Date,
      status: 'OPEN' | 'RESOLVED' = 'OPEN',
    ) =>
      prisma.listingReport.create({
        data: { webId, listingId, reason: 'WRONG', createdAt, status },
      })
    await report(bristol.id, kitchen.id, daysAgo(20))
    await report(bath.id, garden.id, daysAgo(15))
    await report(bath.id, garden.id, daysAgo(10))
    await report(bristol.id, kitchen.id, daysAgo(30), 'RESOLVED')

    expect((await sendDigest()).unhandledReports).toEqual([
      expect.objectContaining({
        webSlug: 'bristol',
        listingTitle: 'Bike Kitchen',
      }),
      expect.objectContaining({
        webSlug: 'bath',
        listingTitle: 'Community Garden',
      }),
    ])
  })
})
