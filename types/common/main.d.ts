import type {
  Category,
  ListingAction,
  ListingEdit,
  ListingSocialMedia,
  Prisma,
  Tag,
} from '@prisma-client'

declare global {
  type Listing = {
    id: number
    title: string
    categoryId?: number
    webId?: number
    website?: string
    description: string
    email?: string
    socials?: ListingSocialMedia[]
    actions?: ListingAction[]
    notes?: string
    seekingVolunteers: boolean
    featured: Date | null
    inactive: boolean
    slug: string
    image?: string
    tags?: Pick<Tag, 'id' | 'label' | 'icon'>[]
    relations?: RelatedListing[]
    relationOf?: RelatedListing[]
    pending: boolean
    category: Pick<Category, 'id' | 'color' | 'label' | 'icon'>
    edits: Pick<ListingEdit, 'id'>[]
    location: {
      latitude?: number
      longitude?: number
      description?: string | null
      noPhysicalLocation?: boolean
    }
    alsoListedIn?: AlsoListedIn[]
    /** The page search engines should index when the listing is in several webs. */
    canonicalUrl?: string
    reachableWebs?: Array<{
      slug: string
      title: string
      location: {
        latitude: number | null
        longitude: number | null
        description: string | null
      } | null
    }>
  }

  /** The few fields of a related listing that get selected. */
  type RelatedListing = Pick<
    Listing,
    'id' | 'title' | 'image' | 'slug' | 'featured'
  > & { category: Pick<Category, 'id' | 'color' | 'label' | 'icon'> }

  /** Another web the listing is placed in, and its slug there. */
  type AlsoListedIn = {
    slug: string
    web: { slug: string; title: string }
  }

  type CategoryWithListings = Prisma.CategoryGetPayload<{
    select: {
      id: true
      createdAt: true
      updatedAt: true
      label: true
      color: true
      icon: true
      webId: true
      _count: { select: { listings: true } }
    }
  }>

  /** A tag as `/api/tags?web=…` returns it, counting its listings in that web. */
  type TagWithListings = Prisma.TagGetPayload<{
    select: {
      id: true
      label: true
      icon: true
      key: true
      retiredAt: true
      webId: true
      _count: { select: { listings: true } }
    }
  }>

  type ListingNodeType = {
    id: string | number
    title: string
    /** Absent on a web page, which loads it on demand: see useWebDescriptions. */
    description?: string
    image: string
    website: string
    seekingVolunteers: boolean
    featured: Date | null
    new: boolean
    category: {
      color: string
      label: string
      icon?: string
    }
    slug: string
    tags: any[]
    label: string
    color: string
    group?: string
    alsoListedIn?: AlsoListedIn[]
  }
}
