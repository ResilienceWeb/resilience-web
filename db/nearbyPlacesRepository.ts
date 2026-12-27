import type { Prisma } from '@prisma-client'
import prisma from '@prisma-rw'
import { FEATURES } from '@helpers/features'
import type { NearbyPlace } from '@helpers/nearbyPlaces'

const locatedListing = {
  inactive: false,
  pending: false,
  location: { latitude: { not: null }, longitude: { not: null } },
}

const webWithMap = {
  published: true,
  deletedAt: null,
  features: { some: { feature: FEATURES.showMap, enabled: true } },
  // Without this, a web yet to add a located listing would be recorded as
  // having no places and not looked at again for a month.
  listings: { some: { listing: locatedListing } },
} satisfies Prisma.WebWhereInput

const withListingLocations = {
  id: true,
  slug: true,
  listings: {
    where: { listing: locatedListing },
    select: {
      listing: {
        select: { location: { select: { latitude: true, longitude: true } } },
      },
    },
  },
} satisfies Prisma.WebSelect

/** Webs with a map whose places are missing or out of date, new ones first. */
export async function getWebsDueForNearbyPlaces(now: Date, limit: number) {
  const newWebs = await prisma.web.findMany({
    where: { ...webWithMap, nearbyPlaces: null },
    orderBy: { id: 'asc' },
    take: limit,
    select: withListingLocations,
  })
  const overdueWebs = await prisma.web.findMany({
    where: { ...webWithMap, nearbyPlaces: { refreshAfter: { lte: now } } },
    orderBy: { nearbyPlaces: { refreshAfter: 'asc' } },
    take: limit - newWebs.length,
    select: withListingLocations,
  })

  return [...newWebs, ...overdueWebs].map(({ id, slug, listings }) => ({
    id,
    slug,
    points: listings.flatMap(({ listing: { location } }) =>
      location?.latitude != null && location.longitude != null
        ? [{ latitude: location.latitude, longitude: location.longitude }]
        : [],
    ),
  }))
}

export async function saveNearbyPlaces(
  webId: number,
  places: NearbyPlace[],
  refreshAfter: Date,
) {
  await prisma.webNearbyPlaces.upsert({
    where: { webId },
    create: { webId, places, refreshAfter },
    update: { places, refreshAfter },
  })
}

/** Keeps the places a web already has, and tries again later. */
export async function postponeNearbyPlaces(webId: number, refreshAfter: Date) {
  await prisma.webNearbyPlaces.upsert({
    where: { webId },
    create: { webId, refreshAfter },
    update: { refreshAfter },
  })
}

export async function getNearbyPlaces(webSlug: string): Promise<NearbyPlace[]> {
  const row = await prisma.webNearbyPlaces.findFirst({
    where: { web: { slug: webSlug, deletedAt: null } },
    select: { places: true },
  })
  return (row?.places ?? []) as NearbyPlace[]
}
