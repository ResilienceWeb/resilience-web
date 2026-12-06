import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchWebDescriptions(
  webSlug: string,
): Promise<Record<string, string>> {
  const { data } = await apiFetch(`/api/webs/${webSlug}/descriptions`)
  return data
}

/**
 * A web's listing descriptions, keyed by placement slug. Fetched once, the
 * first time any caller is `enabled`, and shared by every caller after that.
 */
export default function useWebDescriptions(
  webSlug: string | undefined,
  enabled: boolean,
) {
  const { data, isLoading } = useQuery({
    queryKey: ['web-descriptions', webSlug],
    queryFn: () => fetchWebDescriptions(webSlug),
    enabled: enabled && Boolean(webSlug),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  })

  return { descriptions: data, isLoading }
}
