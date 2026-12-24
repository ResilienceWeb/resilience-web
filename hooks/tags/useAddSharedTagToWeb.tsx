import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

// Refused when the web has a tag of the same name, which the caller should say
async function addSharedTagToWebRequest({
  tagId,
  webId,
}: {
  tagId: number
  webId: number | undefined
}) {
  const { data } = await apiFetch(`/api/tags/${tagId}/web`, {
    method: 'POST',
    json: { webId },
  })
  return data
}

/** Adds a shared tag to the selected web, which puts it in its pickers. */
export default function useAddSharedTagToWeb() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug, selectedWebId: webId } = useAppContext()

  return useMutation({
    mutationFn: ({ tagId }: { tagId: number }) =>
      addSharedTagToWebRequest({ tagId, webId }),
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['tags', { webSlug }] })
      void queryClient.invalidateQueries({
        queryKey: ['sharedTags', { webSlug }],
      })
    },
  })
}
