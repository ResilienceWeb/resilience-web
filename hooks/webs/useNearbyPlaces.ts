import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import type { NearbyPlace } from '@helpers/nearbyPlaces'

type NearbyPlacesResponse = { data: NearbyPlace[]; hasCyclePaths: boolean }

export default function useNearbyPlaces(webSlug: string) {
  const { data } = useQuery({
    queryKey: ['nearby-places', webSlug],
    queryFn: () =>
      apiFetch<NearbyPlacesResponse>(`/api/webs/${webSlug}/nearby-places`),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  return { places: data?.data, hasCyclePaths: data?.hasCyclePaths ?? false }
}
