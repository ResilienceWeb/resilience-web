import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import prisma from '@prisma-rw'
import { metaDescription } from '@helpers/metaDescription'
import { listingPageTitle } from '@helpers/pageTitle'
import { listingStructuredData } from '@helpers/structuredData'
import StructuredData from '@components/structured-data'
import { listingPagePlacements } from '@db/listingRepository'
import { initializeBuildCache } from '../../../lib/build-cache'
import Listing from './Listing'
import getListing, { placementLinks, sortCategoriesByLabel } from './getListing'

type PageProps = {
  params: Promise<{
    subdomain: string
    slug: string
  }>
}

export default async function ListingPage(props: PageProps) {
  const params = await props.params
  const listing = await getListing({
    webSlug: params.subdomain,
    listingSlug: params.slug,
  })

  if (!listing || !listing.category) {
    return notFound()
  }

  return (
    <>
      <StructuredData data={listingStructuredData(listing, listing.web)} />
      <Listing listing={listing} />
    </>
  )
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params
  const listing = await getListing({
    webSlug: params.subdomain,
    listingSlug: params.slug,
  })

  if (!listing) {
    return {}
  }

  const truncatedDescription = metaDescription(listing.description)

  const title = listingPageTitle(listing.title, listing.web.title)
  // A page in an unpublished web stays indexable if the listing is also in a
  // published one: its canonical link already points there.
  const isIndexable = !listing.inactive && listing.reachableWebs.length > 0

  return {
    title,
    description: truncatedDescription,
    openGraph: {
      title,
      description: truncatedDescription,
      images: listing.image ? [{ url: listing.image }] : undefined,
    },
    alternates: {
      canonical: listing.canonicalUrl,
    },
    robots: isIndexable ? undefined : { index: false },
  }
}

export async function generateStaticParams() {
  const limit = process.env.NEXT_BUILD_STATIC_LIMIT
    ? parseInt(process.env.NEXT_BUILD_STATIC_LIMIT, 10)
    : undefined

  // One row per (listing, web). Each one becomes a /<webSlug>/<placementSlug> page.
  const placements = await prisma.listingPlacement.findMany({
    where: {
      categoryId: { not: null },
      web: { deletedAt: null },
      listing: { inactive: false, pending: false },
    },
    include: {
      web: {
        select: {
          slug: true,
          title: true,
          published: true,
          categories: { select: { label: true } },
        },
      },
      category: { select: { id: true, color: true, label: true, icon: true } },
      tags: { select: { id: true, label: true, icon: true } },
      listing: {
        omit: { notes: true, proposerId: true },
        include: {
          socials: true,
          actions: true,
          location: {
            select: {
              latitude: true,
              longitude: true,
              description: true,
              noPhysicalLocation: true,
            },
          },
          edits: { select: { id: true } },
          placements: listingPagePlacements,
        },
      },
    },
    orderBy: [{ featured: 'desc' }, { updatedAt: 'desc' }],
    take: limit,
  })

  // Pre-flatten into listing-shaped objects keyed by (webSlug, slug) so getListing()
  // can hit the cache during build.
  const flattenedForCache = placements.map(
    ({ listing: { placements: listingPlacements, ...listing }, ...p }) => ({
      ...listing,
      slug: p.slug,
      featured: p.featured,
      category: p.category,
      tags: p.tags,
      web: {
        ...p.web,
        categories: sortCategoriesByLabel(p.web.categories),
      },
      ...placementLinks(listingPlacements, {
        webSlug: p.web.slug,
        slug: p.slug,
      }),
    }),
  )
  initializeBuildCache(flattenedForCache as any)

  console.log(
    `[Build] Statically generating ${placements.length} listing pages${limit ? ` (limited by NEXT_BUILD_STATIC_LIMIT=${limit})` : ''}`,
  )

  return placements.map((p) => ({
    subdomain: p.web.slug,
    slug: p.slug,
  }))
}

export const dynamicParams = true
export const revalidate = false
