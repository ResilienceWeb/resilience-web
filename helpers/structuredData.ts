import sanitizeHtml from 'sanitize-html'
import type { CollectionPage, Graph, Place, WithContext } from 'schema-dts'
import { listingUrl, webUrl } from './urls'

const SITE_URL = 'https://www.resilienceweb.org.uk'
const ORGANIZATION_ID = `${SITE_URL}/#organization`

type Coordinates = {
  latitude?: number | null
  longitude?: number | null
  description?: string | null
}

type WebPlace = { title: string; location?: Coordinates | null }

function geo(
  location: Coordinates | null | undefined,
): Pick<Place & object, 'geo'> {
  const { latitude, longitude } = location ?? {}
  if (latitude == null || longitude == null) {
    return {}
  }
  return { geo: { '@type': 'GeoCoordinates', latitude, longitude } }
}

function webPlace({ title, location }: WebPlace): Place {
  return {
    '@type': 'Place',
    name: location?.description || title,
    ...geo(location),
  }
}

export function webStructuredData(
  web: WebPlace & { slug: string; published: boolean },
): WithContext<CollectionPage> | null {
  if (!web.published) {
    return null
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: web.title,
    url: webUrl(web.slug),
    about: webPlace(web),
  }
}

const BLOCK_TAG =
  /<\/?(?:blockquote|br|div|h[1-6]|hr|li|ol|p|pre|table|td|th|tr|ul)\b[^>]*>/gi

function plainText(html: string | null | undefined): string {
  return (
    sanitizeHtml((html ?? '').replace(BLOCK_TAG, ' $& '), {
      allowedTags: [],
      allowedAttributes: {},
    })
      // sanitize-html returns HTML, so these four come back escaped. `&amp;`
      // goes last or `&amp;lt;` would be decoded twice.
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/**
 * Websites and socials are free text, often typed without a scheme, which a
 * crawler would resolve against our own page.
 */
function absoluteUrl(value: string | null | undefined): string | null {
  const address = value?.trim().replace(/^\/+/, '').replace(/\s/g, '%20')
  // A handle such as `@food.hub` would otherwise parse as the domain food.hub.
  if (!address || address.startsWith('@')) {
    return null
  }
  const url = /^https?:/i.test(address) ? address : `https://${address}`
  const parsed = URL.parse(url)
  // An email address, with or without `mailto:`, parses as user info before
  // the host, and would be published as a bogus link carrying the address.
  if (!parsed || parsed.username || parsed.password) {
    return null
  }
  return /[^.]\.[^.]+$/.test(parsed.hostname) ? url : null
}

type ListingToDescribe = {
  slug: string
  canonicalUrl: string
  title: string
  description?: string | null
  website?: string | null
  image?: string | null
  inactive: boolean
  pending: boolean
  socials?: Array<{ url: string }>
  location?: (Coordinates & { noPhysicalLocation?: boolean | null }) | null
  category: { label: string }
  tags?: Array<{ label: string }>
  reachableWebs: WebPlace[]
}

export function listingStructuredData(
  listing: ListingToDescribe,
  web: { slug: string; title: string; published: boolean },
): Graph | null {
  if (listing.inactive || listing.pending || !web.published) {
    return null
  }

  const { canonicalUrl, location, image } = listing
  const website = absoluteUrl(listing.website)
  const sameAs = [
    ...new Set(
      [
        website,
        ...(listing.socials ?? []).map((s) => absoluteUrl(s.url)),
      ].filter((url) => url !== null),
    ),
  ]
  const description = plainText(listing.description)
  const position =
    location && !location.noPhysicalLocation ? geo(location) : undefined

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${canonicalUrl}#organization`,
        mainEntityOfPage: canonicalUrl,
        url: website ?? canonicalUrl,
        name: listing.title,
        ...(description && { description }),
        ...(image && { image }),
        ...(sameAs.length > 0 && { sameAs }),
        ...(location &&
          position?.geo && {
            location: {
              '@type': 'Place',
              ...(location.description && { name: location.description }),
              ...position,
            },
          }),
        areaServed: listing.reachableWebs.map(webPlace),
        keywords: [
          listing.category.label,
          ...(listing.tags ?? []).map((tag) => tag.label),
        ],
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: web.title,
            item: webUrl(web.slug),
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: listing.title,
            item: listingUrl(web.slug, listing.slug),
          },
        ],
      },
    ],
  }
}

/** `<` is escaped so that user-written text can't close the script tag. */
export function serializeStructuredData(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

export function siteStructuredData(): Graph {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': ORGANIZATION_ID,
        name: 'Resilience Web',
        legalName: 'Resilience Web CIC',
        identifier: {
          '@type': 'PropertyValue',
          name: 'Companies House number',
          value: '15322382',
        },
        foundingDate: '2023-12-01',
        url: SITE_URL,
        logo: `${SITE_URL}/apple-touch-icon.png`,
        sameAs: [
          'https://www.facebook.com/resilienceweb',
          'https://instagram.com/resilienceweb',
          'https://www.linkedin.com/company/resilience-web',
          'https://find-and-update.company-information.service.gov.uk/company/15322382',
        ],
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}/#website`,
        name: 'Resilience Web',
        url: SITE_URL,
        publisher: { '@id': ORGANIZATION_ID },
      },
    ],
  }
}
