import type { NetworkData } from '@/app/[subdomain]/Web'

/**
 * Builds the `data` prop the web page receives: its network data. Tests
 * describe listings in plain terms and this puts them in the page's shape.
 * Like the real page, it carries no descriptions: stub them with
 * `stubWebDescriptions`, keyed by the slug made from the title.
 */

export interface ListingFixture {
  title: string
  category: string
  image?: string
  tags?: string[]
  seekingVolunteers?: boolean
  featured?: string | null
}

export const CENTRAL_NODE_ID = 999

export function webData(
  listings: ListingFixture[],
  { webTitle = 'Bristol' } = {},
): NetworkData {
  const categoryLabels = [...new Set(listings.map((l) => l.category))]

  const categoryNodes = categoryLabels.map((label, index) => ({
    id: 1000 + index,
    label,
    group: 'category',
    color: '#b0e3c1',
  }))

  const listingNodes = listings.map((listing, index) => ({
    id: index + 1,
    label: listing.title,
    image: listing.image ?? '',
    group: 'listing',
    slug: listing.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    category: { label: listing.category, color: '#b0e3c1' },
    tags: (listing.tags ?? []).map((label) => ({ label, color: '#b4fdbd' })),
    seekingVolunteers: listing.seekingVolunteers ?? false,
    featured: listing.featured ?? null,
    new: false,
  }))

  // As in the page, only the listings carry a listing's fields.
  const nodes: object[] = [
    { id: CENTRAL_NODE_ID, label: webTitle, group: 'central-node' },
    ...categoryNodes,
    ...listingNodes,
  ]

  return { nodes: nodes as NetworkData['nodes'], edges: [] }
}
