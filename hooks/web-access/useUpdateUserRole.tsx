import { WebRole } from '@prisma-client'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { apiFetch } from '@helpers/api'

interface UpdateUserRoleParams {
  webId?: number
  webSlug?: string
  userEmail: string
  role: WebRole
}

function updateUserRoleRequest(params: UpdateUserRoleParams) {
  return apiFetch('/api/web-access', { method: 'PUT', json: params })
}

export default function useUpdateUserRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: updateUserRoleRequest,
    onSuccess: (_data, variables) => {
      toast.success('Success', {
        description: `User ${variables.userEmail} role updated to ${variables.role.toLowerCase()}`,
        duration: 5000,
      })

      queryClient.invalidateQueries({ queryKey: ['web-access'] })
      queryClient.invalidateQueries({ queryKey: ['web-access-for-web'] })
      queryClient.invalidateQueries({ queryKey: ['my-web-access'] })
      queryClient.invalidateQueries({ queryKey: ['web-access-check'] })
    },
    onError: (error: Error) => {
      toast.error("Couldn't update role", {
        description:
          error.message ||
          "We couldn't update this person's role. Please try again.",
        duration: 5000,
      })
    },
  })
}
