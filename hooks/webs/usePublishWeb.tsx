import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'

function publishWebRequest(webSlug: string) {
  return apiFetch(`/api/webs/${webSlug}/publish`, { method: 'POST' })
}

export default function usePublishWeb(webSlug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => publishWebRequest(webSlug),
    onSuccess: () => {
      captureEvent('web-published', { webSlug })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
    },
  })
}
