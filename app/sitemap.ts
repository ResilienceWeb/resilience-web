import type { MetadataRoute } from 'next'
import { listingUrl, webUrl } from '@helpers/urls'
import { isBuildTime } from '../lib/build-cache'
import { getHygraphClient } from '../lib/hygraph'

const SITE_URL = 'https://www.resilienceweb.org.uk'

async function fetchJson(path: string) {
  const response = await fetch(`${SITE_URL}${path}`)
  if (!response.ok) {
    throw new Error(`${path} responded ${response.status}`)
  }
  return response.json()
}

async function listingPages(): Promise<MetadataRoute.Sitemap> {
  const { listings } = await fetchJson('/api/listings/for-sitemap')
  return listings.map(
    (l: { slug: string; updatedAt: string; web: { slug: string } }) => ({
      url: listingUrl(l.web.slug, l.slug),
      lastModified: l.updatedAt,
    }),
  )
}

async function webPages(): Promise<MetadataRoute.Sitemap> {
  const { webs } = await fetchJson('/api/webs/for-sitemap')
  return webs.flatMap((w: { slug: string; updatedAt: string }) => [
    { url: webUrl(w.slug), lastModified: w.updatedAt },
    { url: `${webUrl(w.slug)}/web`, lastModified: w.updatedAt },
  ])
}

async function newsPages(): Promise<MetadataRoute.Sitemap> {
  // `first` because Hygraph otherwise returns only a short first page.
  const { pages } = await getHygraphClient().request<{
    pages: { slug: string; updatedAt: string }[]
  }>(`{
    pages(where: { displayInBlogSection: true }, first: 100) {
      slug
      updatedAt
    }
  }`)
  return pages.map((page) => ({
    url: `${SITE_URL}/news/${page.slug}`,
    lastModified: page.updatedAt,
  }))
}

/**
 * A source being down mustn't fail the build, so its entries are left out until
 * the next revalidation. From then on, failing keeps the last good sitemap.
 */
async function optionalDuringBuild(
  entries: Promise<MetadataRoute.Sitemap>,
): Promise<MetadataRoute.Sitemap> {
  try {
    return await entries
  } catch (error) {
    if (!isBuildTime()) {
      throw error
    }
    console.error('[RW] Sitemap entries unavailable during build', error)
    return []
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [webs, news, listings] = await Promise.all([
    optionalDuringBuild(webPages()),
    optionalDuringBuild(newsPages()),
    optionalDuringBuild(listingPages()),
  ])

  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/about` },
    { url: `${SITE_URL}/news` },
    { url: `${SITE_URL}/newsletter` },
    { url: `${SITE_URL}/privacy-policy` },
    ...webs,
    ...news,
    ...listings,
  ]
}

export const revalidate = 86400
