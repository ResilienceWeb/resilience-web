import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function removeTagFromWebRequest({
  tagId,
  webId,
}: {
  tagId: number
  webId: number | undefined
}) {
  const { data } = await apiFetch(`/api/tags/${tagId}/web`, {
    method: 'DELETE',
    json: { webId },
  })
  return data
}

/** Removes a shared tag from the selected web, and so from its listings. */
export default function useRemoveTagFromWeb() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug, selectedWebId: webId } = useAppContext()

  return useMutation({
    mutationFn: ({ tagId }: { tagId: number }) =>
      removeTagFromWebRequest({ tagId, webId }),
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['tags', { webSlug }],
      })
      void queryClient.invalidateQueries({
        queryKey: ['sharedTags', { webSlug }],
      })
      void queryClient.invalidateQueries({ queryKey: ['listings'] })
    },
  })
}
