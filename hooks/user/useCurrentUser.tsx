import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'

async function getUserRequest() {
  const { data: user } = await apiFetch('/api/users')
  return user
}

export default function useCurrentUser() {
  const { data: session } = useSession()
  const {
    data: user,
    isPending,
    isSuccess,
  } = useQuery({
    queryKey: ['user'],
    queryFn: getUserRequest,
    enabled: Boolean(session),
  })

  return {
    user,
    isPending,
    isSuccess,
  }
}
