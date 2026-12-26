import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchTagsRequest(webSlug: string) {
  const { data: tags } = await apiFetch<{ data: TagWithListings[] }>(
    `/api/tags?web=${webSlug}`,
  )
  return tags.filter((tag) => tag._count.listings > 0)
}

export default function useTagsPublic({ webSlug }: { webSlug: string }) {
  const {
    data: tags,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['tags', { webSlug, public: true }],
    queryFn: () => fetchTagsRequest(webSlug),
    refetchOnWindowFocus: false,
    staleTime: Infinity,
    enabled: Boolean(webSlug),
  })

  return {
    tags,
    isPending,
    isError,
  }
}
