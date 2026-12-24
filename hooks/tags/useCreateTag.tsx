import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

// Refused when the label is a shared tag's, which the caller should say
async function createTagRequest(tagData: {
  label: string
  icon?: string | null
  webId: number | undefined
}) {
  const { data } = await apiFetch('/api/tags', {
    method: 'POST',
    json: tagData,
  })
  return data
}

export default function useCreateTag() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createTagRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['tags'],
      })
    },
  })
}
