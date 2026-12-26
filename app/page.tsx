import type { Metadata } from 'next'
import prisma from '@prisma-rw'
import { siteStructuredData } from '@helpers/structuredData'
import StructuredData from '@components/structured-data'
import Homepage from './Homepage'

export const metadata: Metadata = {
  title: 'Resilience Web',
  openGraph: {
    type: 'website',
    locale: 'en_GB',
    title: 'Resilience Web',
    images: [{ url: 'static/preview-image.png' }],
    description:
      'A web of connections, showing local groups working to co-create a more socially and environmentally just city.',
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
