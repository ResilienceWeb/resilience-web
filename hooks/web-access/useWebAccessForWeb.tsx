import { skipToken, useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchWebAccessRequest(webSlug: string) {
  const { webAccess } = await apiFetch(`/api/web-access?web=${webSlug}`)
  return webAccess
}

export default function useWebAccess(webSlug?: string) {
  const { data: session } = useSession()
  const { selectedWebSlug } = useAppContext()
  const targetWebSlug = webSlug || selectedWebSlug

  const {
    data: webAccess,
    isPending,
    isFetching,
    isError,
    error,
  } = useQuery({
    queryKey: ['web-access-for-web', { webSlug: targetWebSlug }],
    queryFn: targetWebSlug
      ? () => fetchWebAccessRequest(targetWebSlug)
      : skipToken,
    enabled: Boolean(session),
    refetchOnWindowFocus: false,
  })

  return {
    webAccess,
    isPending,
    isFetching,
    isError,
    error,
  }
}
