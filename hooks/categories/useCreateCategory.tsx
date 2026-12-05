import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function createCategoryRequest(categoryData) {
  const { label, ...otherProperties } = categoryData
  const categoryDataWithCapitalisedLabel = {
    label: label.charAt(0).toUpperCase() + label.slice(1),
    ...otherProperties,
  }

  const { category } = await apiFetch('/api/categories', {
    method: 'POST',
    json: categoryDataWithCapitalisedLabel,
  })
  return category
}

export default function useCreateCategory() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createCategoryRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['categories'],
      })
    },
  })
}
