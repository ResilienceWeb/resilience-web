import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

function trackClickRequest(id: number) {
  return apiFetch(`/api/notifications/${id}/click`, { method: 'POST' })
}

export default function useTrackNotificationClick() {
  const { mutate } = useMutation({
    mutationFn: trackClickRequest,
  })

  return { trackClick: mutate }
}
