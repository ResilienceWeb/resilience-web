import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'

/** `not-a-place` also emails the team to explain what a web is for. */
export type DeleteWebReason = 'not-a-place'

function deleteWebRequest(webSlug: string, reason?: DeleteWebReason) {
  const query = reason ? `?reason=${reason}` : ''
  return apiFetch(`/api/webs/${webSlug}/delete${query}`, { method: 'DELETE' })
}

export default function useDeleteWeb(webSlug: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (reason?: DeleteWebReason) => deleteWebRequest(webSlug, reason),
    onSuccess: (_data, reason) => {
      captureEvent('web-deleted', { webSlug, reason })
      queryClient.invalidateQueries({
        queryKey: ['webs'],
      })
      queryClient.invalidateQueries({
        queryKey: ['webs', { webSlug }],
      })
    },
  })
}
