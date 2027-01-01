import prisma from '@prisma-rw'
import type { WebActivity } from '@helpers/inactiveWebs'

type WebActivityRow = {
  id: number
  slug: string
  title: string
  listing_count: bigint
  team_emails: string[]
  last_activity_at: Date
  deletion_scheduled_at: Date | null
  deletion_reminded_at: Date | null
}

/**
 * Every live web with when its team was last active in it. Worked out from
 * what is already stored rather than kept in a column, so no write path has to
 * remember to update it.
 *
 * Pending listings are left out of both the count and the activity: a visitor
 * proposed them, and the team approving one bumps the listing anyway.
 */
export async function getWebActivity(): Promise<WebActivity[]> {
  const rows = await prisma.$queryRaw<WebActivityRow[]>`
    SELECT
      w.id,
      w.slug,
      w.title,
      w.deletion_scheduled_at,
      w.deletion_reminded_at,
      (
        SELECT COUNT(*)
        FROM listing_placements p
        JOIN listings l ON l.id = p.listing_id
        WHERE p.web_id = w.id AND NOT l.pending
      ) AS listing_count,
      ARRAY(
        SELECT a.user_email FROM web_access a WHERE a.web_id = w.id
      ) AS team_emails,
      GREATEST(
        w.created_at,
        w.updated_at,
        (
          SELECT MAX(GREATEST(p.updated_at, l.updated_at))
          FROM listing_placements p
          JOIN listings l ON l.id = p.listing_id
          WHERE p.web_id = w.id AND NOT l.pending
        ),
        (SELECT MAX(c.updated_at) FROM categories c WHERE c."webId" = w.id),
        (SELECT MAX(t.added_at) FROM web_shared_tags t WHERE t."webId" = w.id),
        (SELECT MAX(a.updated_at) FROM web_access a WHERE a.web_id = w.id),
        (
          -- A site admin closing one isn't the team's activity
          SELECT MAX(r.closed_at)
          FROM listing_reports r
          JOIN users u ON u.id = r.closed_by_id
          JOIN web_access a ON a.user_email = u.email AND a.web_id = r.web_id
          WHERE r.web_id = w.id
        ),
        (
          SELECT MAX(GREATEST(u.last_signed_in_at, s.updated_at))
          FROM web_access a
          JOIN users u ON u.email = a.user_email
          LEFT JOIN sessions s
            ON s.user_id = u.id AND s."impersonatedBy" IS NULL
          WHERE a.web_id = w.id
        )
      ) AS last_activity_at
    FROM "Location" w
    WHERE w.deleted_at IS NULL
  `

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    listingCount: Number(row.listing_count),
    teamEmails: row.team_emails,
    lastActivityAt: row.last_activity_at,
    deletionScheduledAt: row.deletion_scheduled_at,
    deletionRemindedAt: row.deletion_reminded_at,
  }))
}

// Passing updatedAt back stops Prisma's @updatedAt from bumping it, which
// would count the notice itself as activity.
async function updateDeletionNotice(
  webId: number,
  notice: {
    deletionScheduledAt?: Date | null
    deletionRemindedAt: Date | null
  },
) {
  const { updatedAt } = await prisma.web.findUniqueOrThrow({
    where: { id: webId },
    select: { updatedAt: true },
  })
  await prisma.web.update({
    where: { id: webId },
    data: { ...notice, updatedAt },
  })
}

export const setDeletionScheduledAt = (
  webId: number,
  deletionScheduledAt: Date | null,
) =>
  updateDeletionNotice(webId, { deletionScheduledAt, deletionRemindedAt: null })

export const setDeletionRemindedAt = (
  webId: number,
  deletionRemindedAt: Date,
) => updateDeletionNotice(webId, { deletionRemindedAt })

export async function softDeleteInactiveWeb(webId: number, now: Date) {
  await prisma.web.update({
    where: { id: webId },
    data: { deletedAt: now },
  })
}

/** Webs this process deleted since the given date. */
export async function getWebsDeletedForInactivitySince(since: Date) {
  return prisma.web.findMany({
    where: {
      deletedAt: { gte: since },
      deletionScheduledAt: { not: null },
    },
    select: { id: true, slug: true, title: true, deletedAt: true },
    orderBy: { deletedAt: 'asc' },
  })
}
