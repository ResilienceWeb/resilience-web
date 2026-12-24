import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchWebAccessCheckRequest(webSlug?: string, webId?: number) {
  const params = new URLSearchParams()
  if (webSlug) params.set('web', webSlug)
  if (webId) params.set('webId', webId.toString())
  params.set('check', 'access')

  return apiFetch(`/api/web-access/check?${params}`)
}

export default function useWebAccessCheck(webSlug?: string, webId?: number) {
  const { data: session } = useSession()
  const { selectedWebSlug, selectedWebId } = useAppContext()

  const targetWebSlug = webSlug || selectedWebSlug
  const targetWebId = webId || selectedWebId

  const {
    data: accessCheck,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: [
      'web-access-check',
      { webSlug: targetWebSlug, webId: targetWebId },
    ],
    queryFn: () => fetchWebAccessCheckRequest(targetWebSlug, targetWebId),
    enabled: Boolean(session && (targetWebSlug || targetWebId)),
    refetchOnWindowFocus: false,
  })

  const enhancedAccess = {
    hasAccess: accessCheck?.hasAccess || session?.user?.role === 'admin',
    role: session?.user?.role === 'admin' ? 'ADMIN' : accessCheck?.role,
    isOwner: accessCheck?.isOwner || session?.user?.role === 'admin',
    canEdit: accessCheck?.canEdit || session?.user?.role === 'admin',
  }

  return {
    ...enhancedAccess,
    isPending,
    isError,
    error,
  }
}
