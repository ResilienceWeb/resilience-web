import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchListingEditsRequest(webSlug: string, listingSlug: string) {
  const { listingEdits } = await apiFetch(
    `/api/listings/${listingSlug}/edit?web=${webSlug}`,
  )
  return listingEdits
}

export default function useListingEdits(
  listingSlug: string,
  webSlug: string | undefined,
) {
  const {
    data: listingEdits,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listingEdits', { webSlug, listingSlug }],
    queryFn: webSlug
      ? () => fetchListingEditsRequest(webSlug, listingSlug)
      : skipToken,
  })

  return {
    listingEdits,
    isPending,
    isError,
  }
}
