import type { Web } from '@prisma-client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'

function createWebRequest(webData: { slug: string; [field: string]: unknown }) {
  return apiFetch<{ web: Web }>('/api/webs', { method: 'POST', json: webData })
}

export default function useCreateWeb() {
  const queryClient = useQueryClient()
  const { data, isPending, isSuccess, isError, error, mutate } = useMutation({
    mutationFn: createWebRequest,
    onSuccess: (_data, variables) => {
      captureEvent('web-created', { webSlug: variables.slug })
      queryClient.invalidateQueries({
        queryKey: ['webs', { withAdminInfo: false }],
      })
      queryClient.invalidateQueries({ queryKey: ['my-web-access'] })
    },
  })

  return {
    createWeb: mutate,
    data,
    errorMessage: error?.message,
    isPending,
    isSuccess,
    isError,
  }
}
