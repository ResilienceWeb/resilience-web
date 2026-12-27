import type { NextRequest } from 'next/server'
import { isSlug } from '@helpers/utils'
import { getNearbyPlaces } from '@db/nearbyPlacesRepository'

/** The OpenStreetMap places a web's map can show around its listings. */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const { slug } = await props.params
  return Response.json({
    data: isSlug(slug) ? await getNearbyPlaces(slug) : [],
  })
}
