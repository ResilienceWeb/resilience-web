import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchListingRequest(webSlug: string, listingSlug: string) {
  const { listing } = await apiFetch(
    `/api/listings/${listingSlug}?web=${webSlug}`,
  )
  return listing
}

export default function useListing(listingSlug: string) {
  const { selectedWebSlug: webSlug } = useAppContext()
  const {
    data: listing,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listings', 'detail', { webSlug, listingSlug }],
    queryFn: webSlug
      ? () => fetchListingRequest(webSlug, listingSlug)
      : skipToken,
  })

  return {
    listing,
    isPending,
    isError,
  }
}
