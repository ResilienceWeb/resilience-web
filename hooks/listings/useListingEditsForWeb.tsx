import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

type ListingEditForWeb = {
  id: number
  accepted: boolean
  createdAt: string
  listing: { title: string; slug: string | null } | null
  user: { name: string | null; email: string | null } | null
}

async function fetchListingEditsForWebRequest(
  webSlug: string,
  includeAccepted: boolean,
) {
  const params = new URLSearchParams()
  if (includeAccepted) {
    params.append('includeAccepted', 'true')
  }
  const { listingEdits } = await apiFetch<{
    listingEdits: ListingEditForWeb[]
  }>(`/api/webs/${webSlug}/listing-edits?${params.toString()}`)
  return listingEdits
}

export default function useListingEditsForWeb(
  webSlug: string | undefined,
  includeAccepted = false,
) {
  const {
    data: listingEdits,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['listingEditsForWeb', { webSlug, includeAccepted }],
    queryFn: webSlug
      ? () => fetchListingEditsForWebRequest(webSlug, includeAccepted)
      : skipToken,
  })

  return {
    listingEdits,
    isPending,
    isError,
  }
}
