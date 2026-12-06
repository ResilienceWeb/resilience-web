import type { Web } from '@prisma-client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function unpublishWebRequest(webSlug: string) {
  const { web } = await apiFetch<{ web: Web }>(
    `/api/webs/${webSlug}/unpublish`,
    { method: 'POST' },
  )
  return web
}

export default function useUnpublishWeb(webSlug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => unpublishWebRequest(webSlug),
    onSuccess: (data) => {
      // Invalidate and refetch queries related to webs
      queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
      // Update specific web data in cache if needed
      queryClient.invalidateQueries({
        queryKey: ['webs', { webSlug: data.slug }],
      })
    },
  })
}
