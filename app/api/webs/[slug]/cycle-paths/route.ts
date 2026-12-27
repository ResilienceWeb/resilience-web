import type { NextRequest } from 'next/server'
import { isSlug } from '@helpers/utils'
import { getCyclePaths } from '@db/nearbyPlacesRepository'

/**
 * The cycle paths around a web's listings. Apart from the nearby places
 * because they are far larger, and most visitors never switch them on.
 */
export async function GET(
  _request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const { slug } = await props.params
  return Response.json({
    data: isSlug(slug) ? await getCyclePaths(slug) : [],
  })
}
