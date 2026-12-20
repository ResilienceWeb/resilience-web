import type { ListingReportReason } from '@prisma-client'
import prisma from '@prisma-rw'

/** The listing as it appears in one live web, with who to tell about it. */
export function findReportablePlacement(webSlug: string, listingSlug: string) {
  return prisma.listingPlacement.findFirst({
    where: {
      slug: listingSlug,
      web: { slug: webSlug, deletedAt: null },
      listing: { pending: false },
    },
    select: {
      slug: true,
      listing: { select: { id: true, title: true } },
      web: {
        select: {
          id: true,
          slug: true,
          title: true,
          deletionScheduledAt: true,
          webAccess: { select: { email: true } },
        },
      },
    },
  })
}

export function createListingReport(data: {
  listingId: number
  webId: number
  reason: ListingReportReason
  details: string | null
  reporterEmail: string | null
}) {
  return prisma.listingReport.create({ data })
}

/** Every report made from this web, with the listing's slug in this web. */
export async function getListingReportsForWeb(webId: number) {
  const reports = await prisma.listingReport.findMany({
    where: { webId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      createdAt: true,
      reason: true,
      details: true,
      reporterEmail: true,
      status: true,
      closedAt: true,
      closingNote: true,
      closedBy: { select: { name: true, email: true } },
      listing: {
        select: {
          id: true,
          title: true,
          placements: { where: { webId }, select: { slug: true } },
        },
      },
    },
  })

  return reports.map(({ listing: { placements, ...listing }, ...report }) => ({
    ...report,
    // Null once the listing has been taken out of this web
    listing: { ...listing, slug: placements[0]?.slug ?? null },
  }))
}

/**
 * Closes a report that is still open. Returns null if it isn't this web's or
 * someone else closed it first, so the reporter is never told twice.
 */
export async function closeListingReport({
  id,
  webId,
  status,
  closingNote,
  closedById,
}: {
  id: number
  webId: number
  status: 'RESOLVED' | 'DISMISSED'
  closingNote: string | null
  closedById: string
}) {
  const { count } = await prisma.listingReport.updateMany({
    where: { id, webId, status: 'OPEN' },
    data: { status, closingNote, closedById, closedAt: new Date() },
  })
  if (count === 0) return null

  return prisma.listingReport.findUniqueOrThrow({
    where: { id },
    include: {
      listing: { select: { title: true } },
      web: { select: { title: true } },
    },
  })
}

export function getListingReportById(id: number) {
  return prisma.listingReport.findUnique({
    where: { id },
    select: { id: true, webId: true, status: true },
  })
}

/** Reports still open that were made before `before`, across all live webs. */
export function getReportsOpenSince(before: Date) {
  return prisma.listingReport.findMany({
    where: {
      status: 'OPEN',
      createdAt: { lt: before },
      web: { deletedAt: null },
    },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      createdAt: true,
      reason: true,
      listing: { select: { title: true } },
      web: { select: { slug: true, title: true } },
    },
  })
}

/** Forgets the reporter's address on reports closed before `closedBefore`. */
export async function clearReporterEmails(closedBefore: Date) {
  const { count } = await prisma.listingReport.updateMany({
    where: {
      closedAt: { lt: closedBefore },
      reporterEmail: { not: null },
    },
    data: { reporterEmail: null },
  })
  return count
}
