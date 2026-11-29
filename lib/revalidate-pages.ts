import { revalidatePath } from 'next/cache'
import type { Prisma } from '@prisma-client'
import prisma from '@prisma-rw'

const placementsForPaths = {
  select: { slug: true, webId: true, web: { select: { slug: true } } },
} satisfies Prisma.Listing$placementsArgs

/**
 * Every page that shows one of the matching listings: its page in each web it
 * is placed in (they link to each other and share a canonical URL), those webs'
 * home pages, and the pages of listings there that name it as related.
 *
 * Takes a filter so callers can read the paths *before* a write that detaches
 * or renames a placement, when the old address is still known.
 */
export async function findListingPaths(
  where: Prisma.ListingWhereInput,
): Promise<string[]> {
  const listings = await prisma.listing.findMany({
    where,
    select: {
      placements: placementsForPaths,
      relationOf: { select: { placements: placementsForPaths } },
    },
  })

  return listings.flatMap(({ placements, relationOf }) => {
    const webIds = new Set(placements.map((p) => p.webId))
    const relatedPlacements = relationOf
      .flatMap((related) => related.placements)
      .filter((p) => webIds.has(p.webId))

    return [
      ...placements.map((p) => `/${p.web.slug}`),
      ...[...placements, ...relatedPlacements].map(
        (p) => `/${p.web.slug}/${p.slug}`,
      ),
    ]
  })
}

/**
 * Every page that shows something about the web itself: the site's home page,
 * its own, those of webs that list it as related, and its listings' pages in
 * every web.
 */
export async function findWebPaths(webSlug: string): Promise<string[]> {
  const [listingPaths, relatedWebs] = await Promise.all([
    findListingPaths({ placements: { some: { web: { slug: webSlug } } } }),
    prisma.web.findMany({
      where: { relations: { some: { slug: webSlug } } },
      select: { slug: true },
    }),
  ])

  return [
    '/',
    `/${webSlug}`,
    ...relatedWebs.map((web) => `/${web.slug}`),
    ...listingPaths,
  ]
}

export function revalidatePaths(paths: string[]) {
  new Set(paths).forEach((path) => revalidatePath(path))
}
