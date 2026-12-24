import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchWebAccessCheckRequest(webSlug?: string, webId?: number) {
  const params = new URLSearchParams()
  if (webSlug) params.set('web', webSlug)
  if (webId) params.set('webId', webId.toString())
  params.set('check', 'owner')

  const { isOwner } = await apiFetch(`/api/web-access/check?${params}`)
  return isOwner
}

export default function useIsOwnerOfWeb(webSlug?: string, webId?: number) {
  const { data: session } = useSession()
  const { selectedWebSlug, selectedWebId } = useAppContext()

  const targetWebSlug = webSlug || selectedWebSlug
  const targetWebId = webId || selectedWebId

  const {
    data: isOwner,
    isPending,
    isError,
  } = useQuery({
    queryKey: [
      'web-access-check-owner',
      { webSlug: targetWebSlug, webId: targetWebId },
    ],
    queryFn: () => fetchWebAccessCheckRequest(targetWebSlug, targetWebId),
    enabled: Boolean(session && (targetWebSlug || targetWebId)),
    refetchOnWindowFocus: false,
  })

  const hasOwnerAccess = (() => {
    if (session?.user?.role === 'admin') return true
    return isOwner || false
  })()

  return {
    isOwner: hasOwnerAccess,
    isPending,
    isError,
  }
}
