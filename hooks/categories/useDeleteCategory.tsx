import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function deleteCategoryRequest({ id }: { id: number }) {
  const { category } = await apiFetch(`/api/categories/${id}`, {
    method: 'DELETE',
  })
  return category
}

export default function useDeleteCategory() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()

  return useMutation({
    mutationFn: deleteCategoryRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['categories', { webSlug }],
      })
    },
  })
}
