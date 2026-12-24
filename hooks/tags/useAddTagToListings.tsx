import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function addTagToListingsRequest({
  tagId,
  webId,
  addedListingIds,
  removedListingIds,
}: {
  tagId: number
  webId: number | undefined
  addedListingIds: number[]
  removedListingIds: number[]
}) {
  const { tag } = await apiFetch(`/api/tags/${tagId}/listings`, {
    method: 'PUT',
    json: { webId, addedListingIds, removedListingIds },
  })
  return tag
}

export default function useAddTagToListings() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug, selectedWebId: webId } = useAppContext()

  return useMutation({
    // A shared tag is in every web, so the server is told which one to change
    mutationFn: (variables: {
      tagId: number
      addedListingIds: number[]
      removedListingIds: number[]
    }) => addTagToListingsRequest({ ...variables, webId }),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['tags', { webSlug }],
      })
      void queryClient.invalidateQueries({ queryKey: ['listings'] })
    },
  })
}
