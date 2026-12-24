import type { NextRequest } from 'next/server'
import { getTransitionInitiatives } from '@/app/transition/utils'
import prisma from '@prisma-rw'
import { generateSlug, isSlug } from '@helpers/utils'

/**
 * The descriptions of the listings a web page shows, keyed by placement slug.
 * The page leaves them out of its own payload, where they were around 40% of
 * it, and the client asks for them only once a visitor searches, opens a
 * listing or opens the map.
 */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const { slug } = await props.params
  if (!isSlug(slug)) {
    return Response.json({ error: 'Web not found' }, { status: 404 })
  }

  // The Transition page's listings come from Transition Network's feed, not
  // the database. No real web can take this slug: the proxy sends its
  // subdomain to /transition.
  if (slug === 'transition') {
    return Response.json({ data: await getTransitionDescriptions() })
  }

  // The same placements the web page draws: filed under one of the web's
  // categories, on a listing that is neither inactive nor pending.
  const placements = await prisma.listingPlacement.findMany({
    where: {
      category: { web: { slug, deletedAt: null } },
      listing: { inactive: false, pending: false },
    },
    select: { slug: true, listing: { select: { description: true } } },
  })

  const data: Record<string, string> = {}
  for (const placement of placements) {
    if (placement.listing.description) {
      data[placement.slug] = placement.listing.description
    }
  }

  return Response.json({ data })
}

async function getTransitionDescriptions() {
  const data: Record<string, string> = {}
  for (const initiative of await getTransitionInitiatives()) {
    const slug = generateSlug(initiative.title)
    if (initiative.description && !(slug in data)) {
      data[slug] = initiative.description
    }
  }
  return data
}
