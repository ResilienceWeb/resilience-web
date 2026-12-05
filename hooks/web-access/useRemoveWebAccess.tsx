import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiFetch } from '@helpers/api'

interface RemoveWebAccessParams {
  webId?: number
  webSlug?: string
  userEmail: string
}

function removeWebAccessRequest(params: RemoveWebAccessParams) {
  return apiFetch('/api/web-access', { method: 'DELETE', json: params })
}

export default function useRemoveWebAccess() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: removeWebAccessRequest,
    onSuccess: (response, variables) => {
      toast.success('Success', {
        description: `User ${variables.userEmail} removed from web`,
        duration: 5000,
      })

      queryClient.invalidateQueries({ queryKey: ['web-access'] })
      queryClient.invalidateQueries({ queryKey: ['web-access-for-web'] })
      queryClient.invalidateQueries({ queryKey: ['my-web-access'] })
      queryClient.invalidateQueries({ queryKey: ['web-access-check'] })

      // for admin area
      queryClient.invalidateQueries({
        queryKey: [
          'webs',
          { webSlug: response.data.slug, withAdminInfo: true },
        ],
      })
    },
    onError: (error: Error) => {
      toast.error("Couldn't remove person", {
        description:
          error.message ||
          "We couldn't remove this person from the web. Please try again.",
        duration: 5000,
      })
    },
  })
}
