import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiFetch } from '@helpers/api'

interface CancelInviteParams {
  webId?: number
  email: string
}

function cancelInviteRequest(params: CancelInviteParams) {
  return apiFetch('/api/users/invite', { method: 'DELETE', json: params })
}

export default function useCancelInvite() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: cancelInviteRequest,
    onSuccess: (_response, { email }) => {
      toast.success('Success', {
        description: `Invite to ${email} cancelled`,
        duration: 5000,
      })
    },
    onError: (error: Error) => {
      toast.error("Couldn't cancel the invite", {
        description:
          error.message || "We couldn't cancel this invite. Please try again.",
        duration: 5000,
      })
    },
    // Also after an error: the invite may have just been accepted.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['web-access-for-web'] }),
  })
}
