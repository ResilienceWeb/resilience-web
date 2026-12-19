import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { sendEmail, sendMultipleEmails } from '@helpers/email'
import {
  createListing,
  createUserWithWebAccess,
  createWeb,
} from '../../../../../../test/factories'
import { GET, POST } from '../route.ts'

let ip = 0

const report = (webSlug: string, body: Record<string, unknown>) =>
  POST(
    request(`/api/webs/${webSlug}/reports`, {
      method: 'POST',
      body: { recaptchaToken: 'stubbed', ...body },
      // Each call from its own address, so the rate limit stays out of the way
      headers: { 'x-nf-client-connection-ip': `198.51.100.${++ip}` },
    }),
    params({ slug: webSlug }),
  )

async function webWithListing({ team = true } = {}) {
  const web = await createWeb({ slug: 'bristol', title: 'Bristol' })
  const owner = team
    ? (
        await createUserWithWebAccess(web.id, WebRole.OWNER, {
          email: 'owner@example.com',
        })
      ).user
    : null
  const listing = await createListing(web.id, {
    title: 'Bike Kitchen',
    slug: 'bike-kitchen',
  })
  return { web, owner, listing }
}

describe('POST /api/webs/[slug]/reports', () => {
  it("stores the report against this web and emails the web's team", async () => {
    const { web, listing } = await webWithListing()

    const response = await report('bristol', {
      listing: 'bike-kitchen',
      reason: 'WRONG',
      details: 'The website has moved',
      email: 'reporter@example.org',
    })

    expect(response.status).toBe(201)
    expect(await prisma.listingReport.findMany()).toEqual([
      expect.objectContaining({
        webId: web.id,
        listingId: listing.id,
        reason: 'WRONG',
        details: 'The website has moved',
        reporterEmail: 'reporter@example.org',
        status: 'OPEN',
      }),
    ])
    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({
        toEmails: ['owner@example.com'],
        replyTo: 'reporter@example.org',
      }),
    )
    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('never changes the listing itself', async () => {
    const { listing } = await webWithListing()

    for (let i = 0; i < 3; i++) {
      await report('bristol', {
        listing: 'bike-kitchen',
        reason: 'INAPPROPRIATE',
      })
    }

    expect(
      await prisma.listing.findUniqueOrThrow({ where: { id: listing.id } }),
    ).toMatchObject({ inactive: false, pending: false })
    expect(await prisma.listingReport.count()).toBe(3)
  })

  it('takes a report from someone who is not signed in, with no email', async () => {
    await webWithListing()

    const response = await report('bristol', {
      listing: 'bike-kitchen',
      reason: 'NO_LONGER_RUNNING',
    })

    expect(response.status).toBe(201)
    expect(await prisma.listingReport.findFirst()).toMatchObject({
      reporterEmail: null,
      details: null,
    })
  })

  it('refuses a removal request without an email, and stores nothing', async () => {
    await webWithListing()

    const response = await report('bristol', {
      listing: 'bike-kitchen',
      reason: 'REMOVAL_REQUEST',
    })

    expect(response.status).toBe(400)
    expect(await prisma.listingReport.count()).toBe(0)
  })

  it('sends removal requests to info@ as well as the team', async () => {
    await webWithListing()

    await report('bristol', {
      listing: 'bike-kitchen',
      reason: 'REMOVAL_REQUEST',
      email: 'founder@bikekitchen.org',
    })

    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({ toEmails: ['owner@example.com'] }),
    )
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'info@resilienceweb.org.uk',
        replyTo: 'founder@bikekitchen.org',
      }),
    )
  })

  it('sends a report on a web with no team to info@', async () => {
    await webWithListing({ team: false })

    await report('bristol', { listing: 'bike-kitchen', reason: 'WRONG' })

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'info@resilienceweb.org.uk' }),
    )
  })

  it("sends a report on a web that's due to be deleted to info@ instead of the team", async () => {
    const { web } = await webWithListing()
    await prisma.web.update({
      where: { id: web.id },
      data: { deletionScheduledAt: new Date(Date.now() + 86_400_000) },
    })

    await report('bristol', { listing: 'bike-kitchen', reason: 'WRONG' })

    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({ toEmails: [] }),
    )
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'info@resilienceweb.org.uk' }),
    )
  })

  it('goes only to the team of the web it was made from, not every web the listing is in', async () => {
    const { listing } = await webWithListing()
    const bath = await createWeb({ slug: 'bath' })
    await createUserWithWebAccess(bath.id, WebRole.OWNER, {
      email: 'bath@example.com',
    })
    await prisma.listingPlacement.create({
      data: {
        listingId: listing.id,
        webId: bath.id,
        slug: 'bike-kitchen-bath',
      },
    })

    await report('bath', { listing: 'bike-kitchen-bath', reason: 'WRONG' })

    expect(sendMultipleEmails).toHaveBeenCalledWith(
      expect.objectContaining({ toEmails: ['bath@example.com'] }),
    )
    expect(await prisma.listingReport.findFirst()).toMatchObject({
      webId: bath.id,
    })
  })

  it('still accepts the report when the email fails to send', async () => {
    await webWithListing()
    vi.mocked(sendMultipleEmails).mockRejectedValueOnce(
      new Error('Resend down'),
    )

    const response = await report('bristol', {
      listing: 'bike-kitchen',
      reason: 'WRONG',
    })

    expect(response.status).toBe(201)
    expect(await prisma.listingReport.count()).toBe(1)
  })

  it("can't report a listing that isn't in this web, or isn't public yet", async () => {
    await webWithListing()
    await createWeb({ slug: 'bath' })
    const bristol = await prisma.web.findUniqueOrThrow({
      where: { slug: 'bristol' },
    })
    await createListing(bristol.id, { slug: 'proposed', pending: true })

    expect(
      (await report('bath', { listing: 'bike-kitchen', reason: 'WRONG' }))
        .status,
    ).toBe(404)
    expect(
      (await report('bristol', { listing: 'proposed', reason: 'WRONG' }))
        .status,
    ).toBe(404)
  })

  it('rate limits one address', async () => {
    await webWithListing()
    const fromSameAddress = () =>
      POST(
        request('/api/webs/bristol/reports', {
          method: 'POST',
          body: {
            recaptchaToken: 'stubbed',
            listing: 'bike-kitchen',
            reason: 'WRONG',
          },
          headers: { 'x-nf-client-connection-ip': '203.0.113.9' },
        }),
        params({ slug: 'bristol' }),
      )

    for (let i = 0; i < 3; i++) await fromSameAddress()

    expect((await fromSameAddress()).status).toBe(429)
  })
})

describe('GET /api/webs/[slug]/reports', () => {
  const list = (slug: string) =>
    GET(request(`/api/webs/${slug}/reports`), params({ slug }))

  it("shows a web's editors its reports, with the listing's slug in this web", async () => {
    const { web, listing } = await webWithListing()
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    await prisma.listingReport.create({
      data: { webId: web.id, listingId: listing.id, reason: 'WRONG' },
    })
    signInAs({ id: user.id, email: user.email })

    const response = await list('bristol')

    expect(response.status).toBe(200)
    expect((await response.json()).reports).toEqual([
      expect.objectContaining({
        reason: 'WRONG',
        listing: expect.objectContaining({
          title: 'Bike Kitchen',
          slug: 'bike-kitchen',
        }),
      }),
    ])
  })

  it("keeps a web's reports from visitors and other webs' teams", async () => {
    await webWithListing()
    const bath = await createWeb({ slug: 'bath' })
    const { user } = await createUserWithWebAccess(bath.id, WebRole.OWNER)

    expect((await list('bristol')).status).toBe(403)

    signInAs({ id: user.id, email: user.email })
    expect((await list('bristol')).status).toBe(403)
  })
})
