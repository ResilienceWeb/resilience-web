import prisma from '@prisma-rw'

const liveWeb = { deletedAt: null }

/** What happened across the site from `since` until now, and where it stands. */
export async function getWeeklyStats(since: Date) {
  const [
    newWebs,
    publishedWebs,
    newListings,
    proposedListings,
    suggestedEdits,
    acceptedEdits,
    newUsers,
    webViews,
    listingViews,
    listingActions,
    mostViewed,
    totalWebs,
    totalPublishedWebs,
    totalListings,
    totalUsers,
  ] = await Promise.all([
    prisma.web.findMany({
      where: { ...liveWeb, createdAt: { gte: since } },
      select: { slug: true, title: true },
      orderBy: { createdAt: 'asc' },
    }),
    prisma.web.findMany({
      where: { ...liveWeb, publishedAt: { gte: since } },
      select: { slug: true, title: true },
      orderBy: { publishedAt: 'asc' },
    }),
    prisma.listingPlacement.count({
      where: {
        createdAt: { gte: since },
        listing: { pending: false },
        web: liveWeb,
      },
    }),
    prisma.listing.count({
      where: {
        proposerId: { not: null },
        createdAt: { gte: since },
        placements: { some: { web: liveWeb } },
      },
    }),
    prisma.listingEdit.count({
      where: { createdAt: { gte: since }, web: liveWeb },
    }),
    prisma.listingEdit.count({
      where: { accepted: true, updatedAt: { gte: since }, web: liveWeb },
    }),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.webAnalyticsDaily.aggregate({
      where: { eventType: 'view', date: { gte: since }, web: liveWeb },
      _sum: { count: true },
    }),
    prisma.listingAnalyticsDaily.aggregate({
      where: { eventType: 'view', date: { gte: since }, web: liveWeb },
      _sum: { count: true },
    }),
    prisma.listingAnalyticsDaily.aggregate({
      where: {
        eventType: { startsWith: 'action_' },
        date: { gte: since },
        web: liveWeb,
      },
      _sum: { count: true },
    }),
    prisma.webAnalyticsDaily.groupBy({
      by: ['webId'],
      where: { eventType: 'view', date: { gte: since }, web: liveWeb },
      _sum: { count: true },
      orderBy: { _sum: { count: 'desc' } },
      take: 5,
    }),
    prisma.web.count({ where: liveWeb }),
    prisma.web.count({ where: { ...liveWeb, published: true } }),
    prisma.listingPlacement.count({
      where: { listing: { pending: false }, web: liveWeb },
    }),
    prisma.user.count(),
  ])

  const mostViewedWebs = await prisma.web.findMany({
    where: { id: { in: mostViewed.map((row) => row.webId) } },
    select: { id: true, slug: true, title: true },
  })

  return {
    newWebs,
    publishedWebs,
    newListings,
    proposedListings,
    suggestedEdits,
    acceptedEdits,
    newUsers,
    webViews: webViews._sum.count ?? 0,
    listingViews: listingViews._sum.count ?? 0,
    listingActions: listingActions._sum.count ?? 0,
    mostViewedWebs: mostViewed.flatMap((row) => {
      const web = mostViewedWebs.find((web) => web.id === row.webId)
      return web ? [{ ...web, views: row._sum.count ?? 0 }] : []
    }),
    totals: {
      webs: totalWebs,
      publishedWebs: totalPublishedWebs,
      listings: totalListings,
      users: totalUsers,
    },
  }
}

export type WeeklyStats = Awaited<ReturnType<typeof getWeeklyStats>>
