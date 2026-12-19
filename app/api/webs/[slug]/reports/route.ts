import type { NextRequest } from 'next/server'
import { requireWebEditor } from '@/lib/api-authorization'
import { callerIp, rateLimit, tooManyRequests } from '@/lib/rate-limit'
import { verifyRecaptcha } from '@/lib/verify-recaptcha'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { getWebUrl, REMOTE_URL } from '@helpers/config'
import { sendEmail, sendMultipleEmails } from '@helpers/email'
import {
  PLATFORM_TEAM_EMAIL,
  reasonLabel,
  reportRecipients,
  reportSchema,
  type ReportReason,
} from '@helpers/listingReports'
import ListingReportedEmail from '@components/emails/ListingReportedEmail'
import {
  createListingReport,
  findReportablePlacement,
  getListingReportsForWeb,
} from '@db/listingReportRepository'

type Props = { params: Promise<{ slug: string }> }

function platformNote(reason: ReportReason, teamCount: number) {
  if (teamCount === 0) {
    return "This came to you because the web has no team to send it to, or it's due to be deleted."
  }
  return `This came to you as well as the web's team, because it's ${
    reason === 'REMOVAL_REQUEST' ? 'a removal request' : 'about harmful content'
  }.`
}

/** Anyone can report a listing, signed in or not. */
export async function POST(request: NextRequest, props: Props) {
  const { slug: webSlug } = await props.params

  const limit = await rateLimit('listing-report', callerIp(request), 3, 60 * 60)
  if (!limit.ok) {
    return tooManyRequests(
      limit,
      'You have sent several reports already. Please try again later.',
    )
  }

  const body = (await request.json().catch(() => null)) ?? {}

  if (!(await verifyRecaptcha(body.recaptchaToken))) {
    return Response.json(
      {
        error: `We couldn't verify this request automatically. Please email ${PLATFORM_TEAM_EMAIL} and we'll pick it up from there.`,
      },
      { status: 403 },
    )
  }

  const parsed = reportSchema.safeParse(body)
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? 'Invalid report' },
      { status: 400 },
    )
  }
  const { reason, details, email } = parsed.data

  const placement =
    typeof body.listing === 'string'
      ? await findReportablePlacement(webSlug, body.listing)
      : null
  if (!placement) {
    return Response.json({ error: 'Listing not found' }, { status: 404 })
  }
  const { web, listing } = placement

  await createListingReport({
    listingId: listing.id,
    webId: web.id,
    reason,
    details: details || null,
    reporterEmail: email || null,
  })

  // The report is stored and shows in the dashboard, so a failed email is
  // reported to Sentry rather than to the visitor
  try {
    const { team, platform } = reportRecipients({
      reason,
      teamEmails: web.webAccess.map((access) => access.email),
      deletionScheduled: Boolean(web.deletionScheduledAt),
    })
    const emailProps = {
      webTitle: web.title,
      listingTitle: listing.title,
      listingUrl: `${getWebUrl(web.slug)}/${placement.slug}`,
      reason: reasonLabel(reason),
      details: details || null,
      reporterEmail: email || null,
      dashboardUrl: `${REMOTE_URL}/admin/reports`,
    }
    const subject = `${listing.title} on ${web.title} Resilience Web was reported`
    const replyTo = email || undefined

    await Promise.all([
      sendMultipleEmails({
        toEmails: team,
        subject,
        replyTo,
        email: ListingReportedEmail(emailProps),
      }),
      platform &&
        sendEmail({
          to: PLATFORM_TEAM_EMAIL,
          subject,
          replyTo,
          email: ListingReportedEmail({
            ...emailProps,
            platformNote: platformNote(reason, team.length),
          }),
        }),
    ])
  } catch (error) {
    Sentry.captureException(error, {
      extra: { context: 'Emailing a listing report', webSlug },
    })
  }

  return Response.json({ result: 'Report sent' }, { status: 201 })
}

export async function GET(request: NextRequest, props: Props) {
  const { slug } = await props.params

  const web = await prisma.web.findFirst({
    where: { slug, deletedAt: null },
    select: { id: true },
  })
  if (!web) {
    return Response.json({ error: 'Web not found' }, { status: 404 })
  }

  const denied = await requireWebEditor(request, web.id)
  if (denied) return denied

  return Response.json({ reports: await getListingReportsForWeb(web.id) })
}
