import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

export type ListingListItem = Listing & {
  createdAt: string
  updatedAt: string
  /** The listing's place in the web being asked about, and only that one. */
  placements?: { id: number }[]
  /** The other webs the listing is in. */
  sharedWith?: { web: { slug: string; title: string } }[]
}

async function fetchListingsRequest(webSlug: string) {
  const { listings } = await apiFetch<{ listings: ListingListItem[] }>(
    `/api/listings?web=${webSlug}`,
  )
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
    queryFn: webSlug ? () => fetchListingsRequest(webSlug) : skipToken,
  })

  return {
    listings,
    isPending,
    isError,
  }
}
