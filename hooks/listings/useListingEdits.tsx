import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchListingEditsRequest({ queryKey }) {
  const [_queryKey, { webSlug, listingSlug }] = queryKey
  const { listingEdits } = await apiFetch(
    `/api/listings/${listingSlug}/edit?web=${webSlug}`,
  )
  return listingEdits
}

export default function useListingEdits(listingSlug, webSlug) {
  const {
    data: listingEdits,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listingEdits', { webSlug, listingSlug }],
    queryFn: fetchListingEditsRequest,
    enabled: webSlug !== null && webSlug !== undefined,
  })

  return {
    listingEdits,
    isPending,
    isError,
  }
}
