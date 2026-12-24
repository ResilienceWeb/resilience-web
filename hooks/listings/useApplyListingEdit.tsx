import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function applyListingEditRequest({
  listingId,
  listingEditId,
}: {
  listingId: number
  listingEditId: number
}) {
  const { listing } = await apiFetch(`/api/listing/${listingId}/apply-edit`, {
    method: 'POST',
    json: { listingEditId },
  })
  return listing
}

export default function useApplyListingEdit({
  webSlug,
  listingSlug,
}: {
  webSlug: string | undefined
  listingSlug: string
}) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: applyListingEditRequest,
    onSuccess: () => {
      // Clear the edit straight away rather than only invalidating: the listing
      // page we redirect to would otherwise render the cached edit (staleTime
      // keeps it fresh) and refuse to let the listing be edited.
      queryClient.setQueryData(['listingEdits', { webSlug, listingSlug }], [])
      queryClient.invalidateQueries({
        queryKey: ['listingEdits', { webSlug, listingSlug }],
      })
      queryClient.invalidateQueries({
        queryKey: ['listingEditsForWeb', { webSlug }],
      })
      queryClient.invalidateQueries({
        queryKey: ['listings', 'list', { webSlug }],
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['listings', 'detail', { webSlug, listingSlug }],
      })
    },
  })
}
