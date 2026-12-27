import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import type { CyclePath } from '@helpers/nearbyPlaces'

async function fetchCyclePaths(webSlug: string): Promise<CyclePath[]> {
  const { data } = await apiFetch(`/api/webs/${webSlug}/cycle-paths`)
  return data
}

/** Fetched once, the first time they are `enabled`. */
export default function useCyclePaths(webSlug: string, enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['cycle-paths', webSlug],
    queryFn: () => fetchCyclePaths(webSlug),
    enabled,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  return { cyclePaths: data }
}
