import type { Web } from '@prisma-client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

const updateWebFeatureRequest = async (webData: {
  slug: string
  webId: number
  feature: string
  enabled: boolean
}) => {
  const { web } = await apiFetch<{ web: Web }>(`/api/webs/${webData.slug}`, {
    method: 'PATCH',
    json: webData,
  })
  return web
}

export default function useUpdateWebFeature() {
  const queryClient = useQueryClient()

  const { data, isPending, isSuccess, mutate } = useMutation({
    mutationFn: updateWebFeatureRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
    },
  })

  return {
    updateWebFeature: mutate,
    data,
    isPending,
    isSuccess,
  }
}
