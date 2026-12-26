import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function updateUserRequest(userData: {
  name?: string
  subscribed?: boolean
}) {
  const { data: user } = await apiFetch('/api/users', {
    method: 'PATCH',
    json: userData,
  })
  return user
}

export default function useUpdateUser() {
  const queryClient = useQueryClient()

  const { mutate, isPending, isSuccess } = useMutation({
    mutationFn: updateUserRequest,
    onSuccess: (data) => {
      queryClient.setQueryData(['user'], data)
    },
  })

  return {
    updateUser: mutate,
    isPending,
    isSuccess,
  }
}
