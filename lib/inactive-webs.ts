import { findWebPaths, revalidatePaths } from '@/lib/revalidate-pages'
import * as Sentry from '@sentry/nextjs'
import { REMOTE_URL } from '@helpers/config'
import { sendMultipleEmails } from '@helpers/email'
import {
  decideInactiveWebAction,
  deletionDateFrom,
  type InactiveWebAction,
  type WebActivity,
} from '@helpers/inactiveWebs'
import { syncWebMaintainersSegment } from '@helpers/webMaintainersSegment'
import WebScheduledForDeletionEmail from '@components/emails/WebScheduledForDeletionEmail'
import {
  getWebActivity,
  setDeletionRemindedAt,
  setDeletionScheduledAt,
  softDeleteInactiveWeb,
} from '@db/inactiveWebRepository'

export const formatDate = (date: Date) =>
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
      ? `Reminder: ${web.title} Resilience Web will be deleted on ${formatDate(deletionDate)}`
      : `${web.title} Resilience Web will be deleted on ${formatDate(deletionDate)}`,
    email: WebScheduledForDeletionEmail({
      webTitle: web.title,
      deletionDate: formatDate(deletionDate),
      adminUrl: `${REMOTE_URL}/admin`,
      isReminder,
    }),
    throwOnError: true,
  })
}

async function apply(web: WebActivity, action: InactiveWebAction, now: Date) {
  switch (action) {
    case 'schedule': {
      const deletionDate = deletionDateFrom(now)
      // The warning first, so a web nobody could be told about isn't scheduled
      await warnTeam(web, deletionDate, false)
      await setDeletionScheduledAt(web.id, deletionDate)
      return
    }
    case 'remind':
      if (web.deletionScheduledAt) {
        await warnTeam(web, web.deletionScheduledAt, true)
        await setDeletionRemindedAt(web.id, now)
      }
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
export async function runInactiveWebDeletion(now: Date) {
  const webs = await getWebActivity()
  const results: { slug: string; action: InactiveWebAction }[] = []

  for (const web of webs) {
    const action = decideInactiveWebAction(web, now)
    if (!action) continue
    results.push({ slug: web.slug, action })

    try {
      await apply(web, action, now)
    } catch (error) {
      Sentry.captureException(error, {
        extra: { context: 'Deleting inactive webs', webSlug: web.slug, action },
      })
    }
  }

  return { results }
}
