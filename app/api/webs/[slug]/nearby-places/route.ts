import type { NextRequest } from 'next/server'
import { isSlug } from '@helpers/utils'
import { getNearbyPlaces, hasCyclePaths } from '@db/nearbyPlacesRepository'

/**
 * The OpenStreetMap places a web's map can show around its listings, and
 * whether there are cycle paths to ask for too.
 */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const { slug } = await props.params
  if (!isSlug(slug)) {
    return Response.json({ data: [], hasCyclePaths: false })
  }

  const [places, cyclePathsExist] = await Promise.all([
    getNearbyPlaces(slug),
    hasCyclePaths(slug),
  ])
  return Response.json({ data: places, hasCyclePaths: cyclePathsExist })
}
