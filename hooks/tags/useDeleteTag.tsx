import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function deleteTagRequest({ id }) {
  const { tag } = await apiFetch(`/api/tags/${id}`, { method: 'DELETE' })
  return tag
}

export default function useDeleteTag() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()

  return useMutation({
    mutationFn: deleteTagRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['tags', { webSlug }],
      })
    },
  })
}
