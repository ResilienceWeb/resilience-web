import type { NextRequest } from 'next/server'
import { requireCronSecret } from '@/lib/api-authorization'
import { REPORTER_EMAIL_RETENTION_DAYS } from '@helpers/listingReports'
import { clearReporterEmails } from '@db/listingReportRepository'

const DAY_MS = 24 * 60 * 60 * 1000

/** Forgets reporters' addresses once their report has been closed a while. */
export async function POST(request: NextRequest) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const closedBefore = new Date(
    Date.now() - REPORTER_EMAIL_RETENTION_DAYS * DAY_MS,
  )
  return Response.json({ cleared: await clearReporterEmails(closedBefore) })
}
