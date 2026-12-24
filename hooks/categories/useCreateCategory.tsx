import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

type CategoryData = {
  label: string
  color: string
  icon?: string
  webId: number | undefined
}

async function createCategoryRequest(categoryData: CategoryData) {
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
