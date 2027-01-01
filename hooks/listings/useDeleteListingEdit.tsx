import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

function deleteListingEditRequest({
  listingSlug,
  webSlug,
  editId,
}: {
  listingSlug: string
  webSlug: string
  editId: number
}) {
  return apiFetch(
    `/api/listings/${listingSlug}/edit?web=${webSlug}&edit=${editId}`,
    { method: 'DELETE' },
  )
}

export default function useDeleteListingEdit() {
  const queryClient = useQueryClient()

  const {
    mutate: deleteListingEdit,
    isPending,
    isError,
    error,
  } = useMutation({
    mutationFn: deleteListingEditRequest,
    // On failure too: someone else may have dealt with the edit first
    onSettled: (_data, _error, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          'listingEdits',
          { webSlug: variables.webSlug, listingSlug: variables.listingSlug },
        ],
      })
      queryClient.invalidateQueries({
        queryKey: ['listingEditsForWeb', { webSlug: variables.webSlug }],
      })
      queryClient.invalidateQueries({
        queryKey: ['listings', 'list', { webSlug: variables.webSlug }],
      })
    },
  })

  return {
    deleteListingEdit,
    isPending,
    isError,
    error,
  }
}
