import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { sendEmail } from '@helpers/email'
import {
  createListing,
  createUserWithWebAccess,
  createWeb,
} from '../../../../../../../test/factories'
import { PATCH } from '../route.ts'

async function openReport(
  reporterEmail: string | null = 'reporter@example.org',
) {
  const web = await createWeb({ slug: 'bristol', title: 'Bristol' })
  const listing = await createListing(web.id, { title: 'Bike Kitchen' })
  const report = await prisma.listingReport.create({
    data: {
      webId: web.id,
      listingId: listing.id,
      reason: 'WRONG',
      reporterEmail,
    },
  })
  const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
  return { web, listing, report, editor: user }
}

const close = (id: number, body: Record<string, unknown>, slug = 'bristol') =>
  PATCH(
    request(`/api/webs/${slug}/reports/${id}`, { method: 'PATCH', body }),
    params({ slug, id: String(id) }),
  )

describe('PATCH /api/webs/[slug]/reports/[id]', () => {
  it('lets an editor resolve a report with a note, and tells the reporter', async () => {
    const { report, editor } = await openReport()
    signInAs({ id: editor.id, email: editor.email })

    const response = await close(report.id, {
      status: 'RESOLVED',
      note: 'Updated the website',
    })

    expect(response.status).toBe(200)
    expect(
      await prisma.listingReport.findUniqueOrThrow({
        where: { id: report.id },
      }),
    ).toMatchObject({
      status: 'RESOLVED',
      closingNote: 'Updated the website',
      closedById: editor.id,
      closedAt: expect.any(Date),
    })
    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'reporter@example.org' }),
    )
  })

  it("doesn't tell the reporter about a dismissal with no note", async () => {
    const { report, editor } = await openReport()
    signInAs({ id: editor.id, email: editor.email })

    await close(report.id, { status: 'DISMISSED' })

    expect(sendEmail).not.toHaveBeenCalled()
  })

  it('tells the reporter about a dismissal when the team wrote a note', async () => {
    const { report, editor } = await openReport()
    signInAs({ id: editor.id, email: editor.email })

    await close(report.id, {
      status: 'DISMISSED',
      note: 'They still meet weekly',
    })

    expect(sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'reporter@example.org' }),
    )
  })

  it('leaves the other reports on the listing open', async () => {
    const { web, listing, report, editor } = await openReport()
    const other = await prisma.listingReport.create({
      data: {
        webId: web.id,
        listingId: listing.id,
        reason: 'OTHER',
        details: 'x',
      },
    })
    signInAs({ id: editor.id, email: editor.email })

    await close(report.id, { status: 'RESOLVED' })

    expect(
      await prisma.listingReport.findUniqueOrThrow({ where: { id: other.id } }),
    ).toMatchObject({ status: 'OPEN' })
  })

  it("won't close a report twice, so the reporter isn't told twice", async () => {
    const { report, editor } = await openReport()
    signInAs({ id: editor.id, email: editor.email })

    await close(report.id, { status: 'RESOLVED' })
    const second = await close(report.id, { status: 'DISMISSED', note: 'oops' })

    expect(second.status).toBe(409)
    expect(sendEmail).toHaveBeenCalledTimes(1)
  })

  it("doesn't let visitors or other webs' teams close a report", async () => {
    const { report } = await openReport()
    const bath = await createWeb({ slug: 'bath' })
    const { user } = await createUserWithWebAccess(bath.id, WebRole.OWNER)

    expect((await close(report.id, { status: 'RESOLVED' })).status).toBe(403)

    signInAs({ id: user.id, email: user.email })
    expect((await close(report.id, { status: 'RESOLVED' })).status).toBe(403)
    // Nor through their own web's URL
    expect(
      (await close(report.id, { status: 'RESOLVED' }, 'bath')).status,
    ).toBe(404)

    expect(
      await prisma.listingReport.findUniqueOrThrow({
        where: { id: report.id },
      }),
    ).toMatchObject({ status: 'OPEN' })
  })
})
