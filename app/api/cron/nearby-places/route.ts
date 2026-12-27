import type { NextRequest } from 'next/server'
import { requireCronSecret } from '@/lib/api-authorization'
import { refreshNearbyPlaces } from '@/lib/nearby-places'

export async function POST(request: NextRequest) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  return Response.json(await refreshNearbyPlaces(new Date()))
}
