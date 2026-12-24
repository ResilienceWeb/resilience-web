import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'

function deleteWebRequest(webSlug: string) {
  return apiFetch(`/api/webs/${webSlug}/delete`, { method: 'DELETE' })
}

export default function useDeleteWeb(webSlug: string) {
  const queryClient = useQueryClient()
  const router = useRouter()

  return useMutation({
    mutationFn: () => deleteWebRequest(webSlug),
    onSuccess: () => {
      captureEvent('web-deleted', { webSlug })
      queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
      queryClient.invalidateQueries({
        queryKey: ['webs', { webSlug }],
      })
      router.back()
    },
  })
}
