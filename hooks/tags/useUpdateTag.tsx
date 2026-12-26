import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function updateTagRequest(tagData: {
  id: number
  label: string
  icon?: string | null
}) {
  const { tag } = await apiFetch(`/api/tags/${tagData.id}`, {
    method: 'PATCH',
    json: tagData,
  })
  return tag
}

export default function useUpdateTag() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateTagRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['tags'],
      })
    },
  })
}
