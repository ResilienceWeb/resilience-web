import type { Metadata } from 'next'
import prisma from '@prisma-rw'
import { siteStructuredData } from '@helpers/structuredData'
import StructuredData from '@components/structured-data'
import Homepage from './Homepage'

const title =
  'Resilience Web | Find community and environmental groups near you'
const description =
  'Find local groups working on social and environmental justice near you, on maps of community action across the UK curated by the people who live there.'

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    type: 'website',
    locale: 'en_GB',
    title,
    images: [{ url: 'static/preview-image.png' }],
    description,
  },
  twitter: {
    site: '@ResilienceWeb',
  },
  alternates: {
    canonical: 'https://www.resilienceweb.org.uk',
  },
}

export default async function Home() {
  const { webs } = await getData()

  return (
    <>
      <StructuredData data={siteStructuredData()} />
      <Homepage webs={webs} />
    </>
  )
}

async function getData(): Promise<any> {
  const webs = await prisma.web.findMany({
    where: {
      published: true,
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      image: true,
      publishedAt: true,
      _count: {
        select: {
          // Same listings the web's own page shows
          listings: {
            where: {
              categoryId: { not: null },
              listing: { inactive: false, pending: false },
            },
          },
        },
      },
      location: {
        select: {
          latitude: true,
          longitude: true,
          description: true,
        },
      },
    },
  })

  return {
    webs,
  }
}
