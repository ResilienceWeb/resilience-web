import type { WebRole } from '@prisma-client'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'
import type { WebJson } from '@hooks/webs/useWebs'

type MyWebAccess = {
  id: number
  role: WebRole
  createdAt: string
  web: WebJson
}

async function fetchMyWebAccessRequest() {
  const { webAccess } = await apiFetch<{ webAccess: MyWebAccess[] }>(
    '/api/web-access',
  )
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
