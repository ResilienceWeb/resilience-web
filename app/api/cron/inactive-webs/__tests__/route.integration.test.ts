import { WebRole } from '@prisma-client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { sendMultipleEmails } from '@helpers/email'
import { setWebMaintainerMembership } from '@helpers/mailingList'
import {
  createListing,
  createUser,
  createUserWithWebAccess,
  createWeb,
} from '../../../../../test/factories'
import { request } from '../../../../../test/http'
import { POST as digest } from '../digest/route'
import { POST } from '../route'

const SECRET = 'test-cron-secret'
const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS)
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS)

const cronRequest = (path: string) =>
  request(path, {
    method: 'POST',
    headers: { authorization: `Bearer ${SECRET}` },
  })

const run = async () => {
  const response = await POST(cronRequest('/api/cron/inactive-webs'))
  return response.json()
}

/** Moves everything that counts as activity back to `date`. */
async function backdateEverything(date: Date) {
  await prisma.$executeRaw`UPDATE "Location" SET created_at = ${date}, updated_at = ${date}`
  await prisma.$executeRaw`UPDATE listings SET created_at = ${date}, updated_at = ${date}`
  await prisma.$executeRaw`UPDATE listing_placements SET created_at = ${date}, updated_at = ${date}`
  await prisma.$executeRaw`UPDATE categories SET created_at = ${date}, updated_at = ${date}`
  await prisma.$executeRaw`UPDATE web_access SET created_at = ${date}, updated_at = ${date}`
  await prisma.$executeRaw`UPDATE users SET last_signed_in_at = ${date}`
}

/** A web whose team last did anything 7 months ago. */
async function createInactiveWeb(listings = 2) {
  const web = await createWeb({ slug: 'dormant' })
  const { user } = await createUserWithWebAccess(web.id, WebRole.OWNER)
  for (let i = 0; i < listings; i++) await createListing(web.id)
  await backdateEverything(daysAgo(213))
  return { web, user }
}

const getWeb = (id: number) => prisma.web.findUniqueOrThrow({ where: { id } })

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', SECRET)
  vi.stubEnv('INACTIVE_WEB_DELETION', 'live')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('POST /api/cron/inactive-webs', () => {
  it('refuses a caller without the secret', async () => {
    const response = await POST(
      request('/api/cron/inactive-webs', {
        method: 'POST',
        headers: { authorization: 'Bearer wrong' },
      }),
    )
    expect(response.status).toBe(401)
  })

  it('refuses every caller when no secret is configured', async () => {
    vi.stubEnv('CRON_SECRET', '')
    const response = await POST(
      request('/api/cron/inactive-webs', {
        method: 'POST',
        headers: { authorization: 'Bearer ' },
      }),
    )
    expect(response.status).toBe(401)
  })

  it('schedules an inactive web for deletion in 30 days and warns its team', async () => {
    const { web, user } = await createInactiveWeb()

    expect(await run()).toMatchObject({
      mode: 'live',
      results: [{ slug: 'dormant', action: 'schedule' }],
    })

    const scheduled = await getWeb(web.id)
    expect(scheduled.deletionScheduledAt.getTime()).toBeCloseTo(
      daysFromNow(30).getTime(),
      -5,
    )
    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({ toEmails: [user.email] }),
    )
  })

  it("doesn't count being scheduled as activity", async () => {
    await createInactiveWeb()
    await run()

    expect(await run()).toMatchObject({ results: [] })
  })

  it('only reports what it would do in a dry run', async () => {
    vi.stubEnv('INACTIVE_WEB_DELETION', '')
    const { web } = await createInactiveWeb()

    expect(await run()).toMatchObject({
      mode: 'dry-run',
      results: [{ slug: 'dormant', action: 'schedule' }],
    })
    expect((await getWeb(web.id)).deletionScheduledAt).toBeNull()
    expect(sendMultipleEmails).not.toHaveBeenCalled()
  })

  it('never schedules a web with 5 or more listings', async () => {
    const { web } = await createInactiveWeb(5)

    await run()

    expect((await getWeb(web.id)).deletionScheduledAt).toBeNull()
  })

  it('leaves a web alone when someone on its team signed in recently', async () => {
    const { web, user } = await createInactiveWeb()
    await prisma.user.update({
      where: { id: user.id },
      data: { lastSignedInAt: daysAgo(10) },
    })

    await run()

    expect((await getWeb(web.id)).deletionScheduledAt).toBeNull()
  })

  it("doesn't count a visitor proposing a listing as activity", async () => {
    const { web } = await createInactiveWeb()
    await createListing(web.id, { pending: true })

    expect(await run()).toMatchObject({
      results: [{ slug: 'dormant', action: 'schedule' }],
    })
  })

  it("doesn't count someone signing in who isn't on the web's team", async () => {
    await createInactiveWeb()
    await createUser()

    expect(await run()).toMatchObject({
      results: [{ slug: 'dormant', action: 'schedule' }],
    })
  })

  it('keeps an inactive web with nobody to warn', async () => {
    const web = await createWeb({ slug: 'orphan' })
    await backdateEverything(daysAgo(213))

    expect(await run()).toMatchObject({
      results: [{ slug: 'orphan', action: 'skip-no-team' }],
    })
    expect((await getWeb(web.id)).deletionScheduledAt).toBeNull()
  })

  it('cancels the deletion when the team makes a change', async () => {
    const { web } = await createInactiveWeb()
    await run()
    await createListing(web.id)

    expect(await run()).toMatchObject({
      results: [{ slug: 'dormant', action: 'cancel' }],
    })
    expect((await getWeb(web.id)).deletionScheduledAt).toBeNull()
  })

  it('reminds the team a week before the deletion', async () => {
    const { web, user } = await createInactiveWeb()
    await prisma.web.update({
      where: { id: web.id },
      data: { deletionScheduledAt: daysFromNow(6.5) },
    })
    await backdateEverything(daysAgo(213))

    expect(await run()).toMatchObject({
      results: [{ slug: 'dormant', action: 'remind' }],
    })
    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmails: [user.email],
        subject: expect.stringContaining('in a week'),
      }),
    )
  })

  it('soft deletes the web once the date has passed and updates the mailing list', async () => {
    const { web, user } = await createInactiveWeb()
    await prisma.web.update({
      where: { id: web.id },
      data: { deletionScheduledAt: daysAgo(1) },
    })
    await backdateEverything(daysAgo(213))

    await run()

    const deleted = await getWeb(web.id)
    expect(deleted.deletedAt).not.toBeNull()
    expect(deleted.deletionScheduledAt).not.toBeNull()
    expect(setWebMaintainerMembership).toHaveBeenCalledWith(user.email, false)
  })
})

describe('POST /api/cron/inactive-webs/digest', () => {
  it('tells site admins what a dry run would schedule', async () => {
    vi.stubEnv('INACTIVE_WEB_DELETION', '')
    const admin = await createUser({ role: 'admin' })
    await createInactiveWeb()

    const response = await digest(cronRequest('/api/cron/inactive-webs/digest'))

    expect(await response.json()).toMatchObject({
      isDryRun: true,
      wouldBeScheduled: [{ slug: 'dormant' }],
    })
    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({ toEmails: [admin.email] }),
    )
  })

  it('lists webs deleted this week, but not ones an admin deleted by hand', async () => {
    await createUser({ role: 'admin' })
    await createWeb({ slug: 'auto', deletedAt: daysAgo(2) })
    await createWeb({ slug: 'manual', deletedAt: daysAgo(2) })
    await prisma.web.update({
      where: { slug: 'auto' },
      data: { deletionScheduledAt: daysAgo(2) },
    })

    const response = await digest(cronRequest('/api/cron/inactive-webs/digest'))

    expect(await response.json()).toMatchObject({
      isDryRun: false,
      deleted: [{ slug: 'auto' }],
    })
  })
})
