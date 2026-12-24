import type { NextRequest } from 'next/server'
import { getCaller, callerCanEditWeb } from '@/lib/api-authorization'
import * as Sentry from '@sentry/nextjs'
import { z } from 'zod'
import prisma from '@prisma-rw'
import { sendEmail } from '@helpers/email'
import { NOTE_MAX_LENGTH, shouldTellReporter } from '@helpers/listingReports'
import ListingReportClosedEmail from '@components/emails/ListingReportClosedEmail'
import {
  closeListingReport,
  getListingReportById,
} from '@db/listingReportRepository'

const closeSchema = z.object({
  status: z.enum(['RESOLVED', 'DISMISSED']),
  note: z.string().trim().max(NOTE_MAX_LENGTH).optional().default(''),
})

/** Closes a report as resolved or dismissed. */
export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ slug: string; id: string }> },
) {
  const { slug, id } = await props.params

  const web = await prisma.web.findFirst({
    where: { slug, deletedAt: null },
    select: { id: true },
  })
  const caller = await getCaller(request)
  if (!web || !caller || !(await callerCanEditWeb(caller, web.id))) {
    return Response.json(
      { error: "You don't have enough permissions to perform this action." },
      { status: 403 },
    )
  }

  const parsed = closeSchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) {
    return Response.json({ error: 'Invalid request' }, { status: 400 })
  }

  const existing = await getListingReportById(Number(id))
  if (!existing || existing.webId !== web.id) {
    return Response.json({ error: 'Report not found' }, { status: 404 })
  }

  const report = await closeListingReport({
    id: existing.id,
    webId: web.id,
    status: parsed.data.status,
    closingNote: parsed.data.note || null,
    closedById: caller.id,
  })
  if (!report) {
    return Response.json(
      { error: 'This report has already been closed' },
      { status: 409 },
    )
  }

  if (report.reporterEmail && shouldTellReporter(report)) {
    try {
      await sendEmail({
        to: report.reporterEmail,
        subject: `Your report about ${report.listing.title}`,
        email: ListingReportClosedEmail({
          webTitle: report.web.title,
          listingTitle: report.listing.title,
          resolved: report.status === 'RESOLVED',
          note: report.closingNote,
        }),
      })
    } catch (error) {
      Sentry.captureException(error, {
        extra: { context: 'Telling a reporter their report was closed' },
      })
    }
  }

  return Response.json({
    report: {
      id: report.id,
      status: report.status,
      closedAt: report.closedAt,
      closingNote: report.closingNote,
    },
  })
}
