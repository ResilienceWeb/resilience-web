export const LISTING_THRESHOLD = 5
export const INACTIVITY_MONTHS = 6
export const NOTICE_DAYS = 30
export const REMINDER_DAYS_BEFORE = 7

const DAY_MS = 24 * 60 * 60 * 1000

export type WebActivity = {
  id: number
  slug: string
  title: string
  listingCount: number
  teamEmails: string[]
  lastActivityAt: Date
  deletionScheduledAt: Date | null
  deletionRemindedAt: Date | null
}

export type InactiveWebAction =
  'schedule' | 'cancel' | 'remind' | 'delete' | 'skip-no-team'

export const inactivityCutoff = (now: Date) => {
  const cutoff = new Date(now)
  cutoff.setMonth(cutoff.getMonth() - INACTIVITY_MONTHS)
  return cutoff
}

export const isInactiveWeb = (web: WebActivity, now: Date) =>
  web.listingCount < LISTING_THRESHOLD &&
  web.lastActivityAt < inactivityCutoff(now)

export const deletionDateFrom = (now: Date) =>
  new Date(now.getTime() + NOTICE_DAYS * DAY_MS)

export const scheduledOn = (deletionScheduledAt: Date) =>
  new Date(deletionScheduledAt.getTime() - NOTICE_DAYS * DAY_MS)

/** Whole days left until the deletion, counting a part day as one. */
export const daysUntil = (date: Date, now: Date) =>
  Math.ceil((date.getTime() - now.getTime()) / DAY_MS)

/**
 * What the daily run does to one web. The reminder goes out 7 days before the
 * deletion, or on the next run if that one was missed or couldn't send it.
 */
export function decideInactiveWebAction(
  web: WebActivity,
  now: Date,
): InactiveWebAction | null {
  const inactive = isInactiveWeb(web, now)

  if (web.deletionScheduledAt) {
    if (!inactive) return 'cancel'
    if (web.deletionScheduledAt <= now) return 'delete'
    if (
      !web.deletionRemindedAt &&
      daysUntil(web.deletionScheduledAt, now) <= REMINDER_DAYS_BEFORE
    ) {
      return 'remind'
    }
    return null
  }

  if (!inactive) return null
  // Never delete a web without having warned someone about it
  if (web.teamEmails.length === 0) return 'skip-no-team'
  return 'schedule'
}
