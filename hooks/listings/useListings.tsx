import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchListingsRequest({ queryKey }) {
  const [_key1, _key2, { webSlug }] = queryKey
  const { listings } = await apiFetch(`/api/listings?web=${webSlug}`)
  return listings
}

export default function useListings() {
  const { selectedWebSlug: webSlug } = useAppContext()
  const {
    data: listings,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listings', 'list', { webSlug }],
    queryFn: fetchListingsRequest,
    enabled: webSlug !== null && webSlug !== undefined,
  })

  return {
    listings,
    isPending,
    isError,
  }
}
