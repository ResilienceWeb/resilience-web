import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

export async function fetchListingRequest({ queryKey }) {
  const [_key1, _key2, { webSlug, listingSlug }] = queryKey
  const { listing } = await apiFetch(
    `/api/listings/${listingSlug}?web=${webSlug}`,
  )
  return listing
}

export default function useListing(listingSlug) {
  const { selectedWebSlug: webSlug } = useAppContext()
  const {
    data: listing,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listings', 'detail', { webSlug, listingSlug }],
    queryFn: fetchListingRequest,
  })

  return {
    listing,
    isPending,
    isError,
  }
}
