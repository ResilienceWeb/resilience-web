import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import type { NearbyPlace } from '@helpers/nearbyPlaces'

async function fetchNearbyPlaces(webSlug: string): Promise<NearbyPlace[]> {
  const { data } = await apiFetch(`/api/webs/${webSlug}/nearby-places`)
  return data
}

export default function useNearbyPlaces(webSlug: string) {
  const { data } = useQuery({
    queryKey: ['nearby-places', webSlug],
    queryFn: () => fetchNearbyPlaces(webSlug),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  return { places: data }
}
