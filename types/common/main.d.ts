import { Prisma } from '@prisma-client'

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
    tags?: Tag[]
    relations?: Listing[]
    relationOf?: Listing[]
    pending: boolean
    category: Category
    edits: ListingEdit[]
    location: {
      latitude?: number
      longitude?: number
      description?: string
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
    web?: {
      id: number
      slug: string
      title: string
      published: boolean
      categories: Array<{ label: string }>
    }
  }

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
    id: number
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
