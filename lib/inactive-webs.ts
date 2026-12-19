import { findWebPaths, revalidatePaths } from '@/lib/revalidate-pages'
import * as Sentry from '@sentry/nextjs'
import { REMOTE_URL } from '@helpers/config'
import { sendMultipleEmails } from '@helpers/email'
import {
  decideInactiveWebAction,
  isInactiveWeb,
  scheduledOn,
  deletionDateFrom,
  type InactiveWebAction,
  type WebActivity,
} from '@helpers/inactiveWebs'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import InactiveWebsDigestEmail from '@components/emails/InactiveWebsDigestEmail'
import WebScheduledForDeletionEmail from '@components/emails/WebScheduledForDeletionEmail'
import {
  getSiteAdminEmails,
  getWebActivity,
  getWebsDeletedForInactivitySince,
  setDeletionScheduledAt,
  softDeleteInactiveWeb,
} from '@db/inactiveWebRepository'

export type DeletionMode = 'dry-run' | 'live'

/** Anything but an explicit "live" is a dry run, so a missing variable is safe. */
export const deletionModeFromEnv = (): DeletionMode =>
  process.env.INACTIVE_WEB_DELETION === 'live' ? 'live' : 'dry-run'

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/London',
  })

async function warnTeam(
  web: WebActivity,
  deletionDate: Date,
  isReminder: boolean,
) {
  await sendMultipleEmails({
    toEmails: web.teamEmails,
    subject: isReminder
      ? `${web.title} Resilience Web will be deleted in a week`
      : `${web.title} Resilience Web will be deleted on ${formatDate(deletionDate)}`,
    email: WebScheduledForDeletionEmail({
      webTitle: web.title,
      deletionDate: formatDate(deletionDate),
      adminUrl: `${REMOTE_URL}/admin`,
      isReminder,
    }),
  })
}

async function apply(web: WebActivity, action: InactiveWebAction, now: Date) {
  switch (action) {
    case 'schedule': {
      const deletionDate = deletionDateFrom(now)
      await setDeletionScheduledAt(web.id, deletionDate)
      await warnTeam(web, deletionDate, false)
      return
    }
    case 'remind':
      await warnTeam(web, web.deletionScheduledAt, true)
      return
    case 'cancel':
      await setDeletionScheduledAt(web.id, null)
      return
    case 'delete':
      await softDeleteInactiveWeb(web.id, now)
      await syncWebMaintainersSegment(web.teamEmails)
      revalidatePaths(await findWebPaths(web.slug))
      return
    case 'skip-no-team':
      return
  }
}

/**
 * The daily run. Each web is handled on its own, so one that fails is reported
 * and retried the next day without holding up the rest.
 */
export async function runInactiveWebDeletion({
  now,
  mode,
}: {
  now: Date
  mode: DeletionMode
}) {
  const webs = await getWebActivity()
  const results: { slug: string; action: InactiveWebAction }[] = []

  for (const web of webs) {
    const action = decideInactiveWebAction(web, now)
    if (!action) continue
    results.push({ slug: web.slug, action })
    if (mode !== 'live') continue

    try {
      await apply(web, action, now)
    } catch (error) {
      Sentry.captureException(error, {
        extra: { context: 'Deleting inactive webs', webSlug: web.slug, action },
      })
    }
  }

  return { mode, results }
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

export async function sendInactiveWebsDigest({
  now,
  mode,
}: {
  now: Date
  mode: DeletionMode
}) {
  const weekAgo = new Date(now.getTime() - WEEK_MS)
  const [webs, deleted, adminEmails] = await Promise.all([
    getWebActivity(),
    getWebsDeletedForInactivitySince(weekAgo),
    getSiteAdminEmails(),
  ])

  const inactiveUnscheduled = webs.filter(
    (web) => !web.deletionScheduledAt && isInactiveWeb(web, now),
  )
  const lastActive = (web: WebActivity) =>
    `last active ${formatDate(web.lastActivityAt)}, ${web.listingCount} listings`

  const digest = {
    isDryRun: mode !== 'live',
    wouldBeScheduled:
      mode === 'live'
        ? []
        : inactiveUnscheduled
            .filter((web) => web.teamEmails.length > 0)
            .map((web) => ({ ...web, detail: lastActive(web) })),
    scheduled: webs
      .filter((web) => web.deletionScheduledAt)
      .map((web) => ({
        ...web,
        detail: `deleted on ${formatDate(web.deletionScheduledAt)}${
          scheduledOn(web.deletionScheduledAt) >= weekAgo
            ? ' (new this week)'
            : ''
        }`,
      })),
    deleted: deleted.map((web) => ({
      ...web,
      detail: `deleted ${formatDate(web.deletedAt)}`,
    })),
    skipped: inactiveUnscheduled
      .filter((web) => web.teamEmails.length === 0)
      .map((web) => ({ ...web, detail: lastActive(web) })),
  }

  await sendMultipleEmails({
    toEmails: adminEmails,
    subject: digest.isDryRun
      ? 'Inactive webs this week (dry run)'
      : 'Inactive webs this week',
    email: InactiveWebsDigestEmail(digest),
  })

  return digest
}
