import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

type CategoryUpdate = {
  id: number
  label: string
  color: string
  icon?: string
}

async function updateCategoryRequest(categoryData: CategoryUpdate) {
  const { data } = await apiFetch(`/api/categories/${categoryData.id}`, {
    method: 'PATCH',
    json: categoryData,
  })
  return data
}

export default function useUpdateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateCategoryRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['categories'],
      })
    },
  })
}
