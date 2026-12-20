import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'

async function fetchMyWebAccessRequest() {
  const { webAccess } = await apiFetch('/api/web-access')
  return webAccess
}

export default function useMyWebAccess() {
  const { data: session } = useSession()

  const {
    data: webAccess,
    isPending,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ['my-web-access'],
    queryFn: fetchMyWebAccessRequest,
    enabled: Boolean(session),
    refetchOnWindowFocus: false,
  })

  const accessibleWebs =
    webAccess?.map((access) => ({
      ...access.web,
      role: access.role,
      accessId: access.id,
      accessCreatedAt: access.createdAt,
    })) || []

  const ownedWebs = accessibleWebs.filter((web) => web.role === 'OWNER')
  const editableWebs = accessibleWebs.filter((web) => web.role === 'EDITOR')

  return {
    webAccess,
    accessibleWebs,
    ownedWebs,
    editableWebs,
    isPending,
    isFetching,
    isError,
    error,
  }
}
