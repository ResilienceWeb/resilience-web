import { useQuery } from '@tanstack/react-query'

async function fetchWebDescriptions(
  webSlug: string,
): Promise<Record<string, string>> {
  const response = await fetch(`/api/webs/${webSlug}/descriptions`)
  if (!response.ok) {
    throw new Error(`Could not load descriptions for ${webSlug}`)
  }
  const { data } = await response.json()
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
