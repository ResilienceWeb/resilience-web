import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

function deleteListingEditRequest({
  listingSlug,
  webSlug,
}: {
  listingSlug: string
  webSlug: string
}) {
  return apiFetch(`/api/listings/${listingSlug}/edit?web=${webSlug}`, {
    method: 'DELETE',
  })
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
    onSuccess: (_, variables) => {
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
