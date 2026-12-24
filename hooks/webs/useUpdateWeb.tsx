import type { Web } from '@prisma-client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function updateWebRequest(webData: {
  slug: string
  [field: string]: unknown
}) {
  const formData = new FormData()
  Object.keys(webData).forEach((key) =>
    formData.append(key, webData[key] as string | Blob),
  )

  const { web } = await apiFetch<{ web: Web }>(`/api/webs/${webData.slug}`, {
    method: 'PUT',
    body: formData,
  })
  return web
}

export default function useUpdateWeb() {
  const queryClient = useQueryClient()

  const { data, isPending, isSuccess, error, mutate } = useMutation({
    mutationFn: updateWebRequest,
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
    },
  })

  return {
    updateWeb: mutate,
    data,
    isPending,
    isSuccess,
    error,
  }
}
