import { skipToken, useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchWebAccessRequest(webSlug: string) {
  return apiFetch(`/api/web-access?web=${webSlug}`)
}

export default function useWebAccess(webSlug?: string) {
  const { data: session } = useSession()
  const { selectedWebSlug } = useAppContext()
  const targetWebSlug = webSlug || selectedWebSlug

  const { data, isPending, isFetching, isError, error } = useQuery({
    queryKey: ['web-access-for-web', { webSlug: targetWebSlug }],
    queryFn: targetWebSlug
      ? () => fetchWebAccessRequest(targetWebSlug)
      : skipToken,
    enabled: Boolean(session),
    refetchOnWindowFocus: false,
  })

  return {
    webAccess: data?.webAccess,
    invites: data?.invites,
    isPending,
    isFetching,
    isError,
    error,
  }
}
