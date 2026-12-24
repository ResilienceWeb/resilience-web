import { sendEmail } from '@helpers/email'
import { isInactiveWeb, scheduledOn } from '@helpers/inactiveWebs'
import { OPEN_TOO_LONG_DAYS, reasonLabel } from '@helpers/listingReports'
import WeeklyDigestEmail from '@components/emails/WeeklyDigestEmail'
import {
  getWebActivity,
  getWebsDeletedForInactivitySince,
} from '@db/inactiveWebRepository'
import { getReportsOpenSince } from '@db/listingReportRepository'
import { getWeeklyStats } from '@db/weeklyStatsRepository'
import { formatDate } from './inactive-webs'

export const WEEKLY_DIGEST_TO = 'info@resilienceweb.org.uk'

const DAY_MS = 24 * 60 * 60 * 1000
const WEEK_MS = 7 * DAY_MS

export async function buildWeeklyDigest(now: Date) {
  const weekAgo = new Date(now.getTime() - WEEK_MS)
  const [stats, webs, deleted, unhandledReports] = await Promise.all([
    getWeeklyStats(weekAgo),
    getWebActivity(),
    getWebsDeletedForInactivitySince(weekAgo),
    getReportsOpenSince(new Date(now.getTime() - OPEN_TOO_LONG_DAYS * DAY_MS)),
  ])

  const scheduled = webs.flatMap((web) =>
    web.deletionScheduledAt
      ? [{ ...web, deletionScheduledAt: web.deletionScheduledAt }]
      : [],
  )

  return {
    weekStarting: formatDate(weekAgo),
    stats,
    activeWebs: webs.filter((web) => web.lastActivityAt >= weekAgo).length,
    unhandledReports: unhandledReports.map((report) => ({
      id: report.id,
      webSlug: report.web.slug,
      webTitle: report.web.title,
      listingTitle: report.listing.title,
      detail: `${reasonLabel(report.reason)}, reported ${formatDate(report.createdAt)}`,
    })),
    inactive: {
      newlyScheduled: scheduled
        .filter((web) => scheduledOn(web.deletionScheduledAt) >= weekAgo)
        .map((web) => ({
          slug: web.slug,
          title: web.title,
          detail: `to be deleted ${formatDate(web.deletionScheduledAt)}`,
        })),
      stillScheduled: scheduled
        .filter((web) => scheduledOn(web.deletionScheduledAt) < weekAgo)
        .map((web) => ({
          slug: web.slug,
          title: web.title,
          detail: `to be deleted ${formatDate(web.deletionScheduledAt)}`,
        })),
      deleted: deleted.map((web) => ({
        slug: web.slug,
        title: web.title,
        detail: web.deletedAt
          ? `deleted ${formatDate(web.deletedAt)}`
          : 'deleted',
      })),
      keptWithNoTeam: webs
        .filter(
          (web) =>
            !web.deletionScheduledAt &&
            web.teamEmails.length === 0 &&
            isInactiveWeb(web, now),
        )
        .map((web) => ({
          slug: web.slug,
          title: web.title,
          detail: `last active ${formatDate(web.lastActivityAt)}`,
        })),
    },
  }
}

export type WeeklyDigest = Awaited<ReturnType<typeof buildWeeklyDigest>>

export async function sendWeeklyDigest(now: Date) {
  const digest = await buildWeeklyDigest(now)
  await sendEmail({
    to: WEEKLY_DIGEST_TO,
    subject: `Resilience Web: the week since ${digest.weekStarting}`,
    email: WeeklyDigestEmail(digest),
  })
  return digest
}
