import type { Tag } from '@prisma-client'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchTagsRequest({ queryKey }) {
  const [_key, { webSlug }] = queryKey
  const { data: tags } = await apiFetch(`/api/tags?web=${webSlug}`)
  return tags.filter((tag) => tag._count.listings > 0)
}

export default function useTagsPublic({ webSlug }) {
  const {
    data: tags,
    isPending,
    isError,
  } = useQuery<Tag[]>({
    queryKey: ['tags', { webSlug, public: true }],
    queryFn: fetchTagsRequest,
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
