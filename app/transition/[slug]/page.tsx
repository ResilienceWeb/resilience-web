import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { metaDescription } from '@helpers/metaDescription'
import { listingUrl } from '@helpers/urls'
import { generateSlug } from '@helpers/utils'
import { isBuildTime } from '../../../lib/build-cache'
import Listing from '../../[subdomain]/[slug]/Listing'
import {
  CATEGORY_COLOR_MAPPING,
  TAG_COLOR_MAPPING,
  getRegionFromCountries,
  getTransitionInitiatives,
  type TransitionInitiative,
} from '../utils'

type PageProps = { params: Promise<{ slug: string }> }

export default async function TransitionListingPage(props: PageProps) {
  const params = await props.params
  const listing = await getListing({
    listingSlug: params.slug,
  })

  if (!listing) {
    return notFound()
  }

  return <Listing listing={listing} />
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params
  const listing = await getListing({
    listingSlug: params.slug,
  })

  if (!listing) {
    return {}
  }

  const truncatedDescription = metaDescription(listing.description)

  return {
    title: `${listing.title} | Resilience Web`,
    description: truncatedDescription,
    openGraph: {
      title: `${listing.title} | Resilience Web`,
      description: truncatedDescription,
      images: listing.image ? [{ url: listing.image }] : undefined,
    },
    alternates: {
      canonical: listingUrl('transition', listing.slug),
    },
  }
}

export async function generateStaticParams() {
  try {
    const listings = await getTransitionInitiatives()
    const slugs = new Set(listings.map((l) => generateSlug(l.title)))
    return [...slugs].map((slug) => ({ slug }))
  } catch (err) {
    console.error('[RW] Transition generateStaticParams fetch failed', err)

    // Return empty array to prevent build failure
    // This means no static paths will be generated, but pages can still be rendered on-demand
    return []
  }
}

async function getListing({
  listingSlug,
}: {
  listingSlug: string
}): Promise<any> {
  try {
    return transformAndFindListing(
      await getTransitionInitiatives(),
      listingSlug,
    )
  } catch (err) {
    console.error('[RW] Transition getListing fetch failed', err)
    // Outside the build, let it fail: null would cache a 404 for a real page
    // until the next revalidation.
    if (!isBuildTime()) throw err
    return null
  }
}

function transformAndFindListing(
  data: TransitionInitiative[],
  listingSlug: string,
) {
  const cleanedData = data.map((item) => {
    const categoryLabel = getRegionFromCountries(item.countries)

    const itemTags: { id: number; label: string; color?: string }[] = []
    item.tags?.forEach((tagLabel) => {
      const tagId = itemTags.length + 1
      itemTags.push({
        id: tagId,
        label: tagLabel,
        color: TAG_COLOR_MAPPING[tagLabel],
      })
    })

    return {
      id: item.id,
      title: item.title,
      slug: generateSlug(item.title),
      description: item.description,
      website: item.url, // or item.contact.website?
      image: item.logo,
      facebook: item.contact.facebook,
      instagram: item.contact.instagram,
      twitter: item.contact.twitter,
      category: {
        color: CATEGORY_COLOR_MAPPING[categoryLabel] ?? '#000000',
        label: categoryLabel,
      },
      location: {
        latitude: item.location.lat,
        longitude: item.location.lng,
        description: item.location.label,
      },
      tags: itemTags,
      label: item.title,
      color: CATEGORY_COLOR_MAPPING[categoryLabel] ?? '#000000',
    }
  })

  const listing = cleanedData.find((item) => item.slug === listingSlug)

  if (!listing) {
    return null
  }

  return listing
}

export const dynamicParams = true
export const revalidate = 86400
