import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import type { Web, WebLocation } from '@prisma-client'
import prisma from '@prisma-rw'
import { metaDescription } from '@helpers/metaDescription'
import { isSlug } from '@helpers/utils'
import WebHome from './WebHome'

type PageProps = { params: Promise<{ subdomain: string }> }

export default async function WebHomePage(props: PageProps) {
  const params = await props.params
  const { subdomain: webSlug } = params
  const data = await getData({ webSlug })

  if (!data) {
    return notFound()
  }

  return (
    <WebHome
      webData={data.webData}
      listingsCount={data.listingsCount}
      categoriesCount={data.categoriesCount}
    />
  )
}

export async function generateMetadata(props: PageProps): Promise<Metadata> {
  const params = await props.params
  const { subdomain: webSlug } = params
  if (!isSlug(webSlug)) {
    return {}
  }

  const webData = await prisma.web.findFirst({
    where: {
      slug: webSlug,
      deletedAt: null,
    },
  })

  if (!webData) {
    return {}
  }

  const truncatedDescription =
    metaDescription(webData.description) ||
    `${webData.title} Resilience Web: a map of local groups working to co-create a more socially and environmentally just place.`

  return {
    title: `${webData.title} Resilience Web`,
    description: truncatedDescription,
    openGraph: {
      title: `${webData.title} Resilience Web`,
      description: truncatedDescription,
      images: webData.image ? [{ url: webData.image }] : undefined,
    },
    alternates: {
      canonical: `https://${webData.slug}.resilienceweb.org.uk/web`,
    },
    robots: webData.published ? undefined : { index: false },
  }
}

type Data = {
  webData: Web & {
    location?: WebLocation | null
  }
  listingsCount: number
  categoriesCount: number
}

async function getData({ webSlug }: { webSlug: string }): Promise<Data | null> {
  if (!isSlug(webSlug)) {
    return null
  }

  const webData = await prisma.web.findFirst({
    where: {
      slug: webSlug,
      deletedAt: null,
    },
    include: {
      relations: true,
      location: true,
    },
  })

  if (!webData) {
    console.log(`[RW] Web not found for webSlug ${webSlug}`)
    return null
  }

  const [listingsCount, categoriesCount] = await Promise.all([
    prisma.listingPlacement.count({
      where: {
        webId: webData.id,
        listing: { inactive: false, pending: false },
      },
    }),
    prisma.category.count({
      where: { webId: webData.id },
    }),
  ])

  return {
    webData,
    listingsCount,
    categoriesCount,
  }
}
