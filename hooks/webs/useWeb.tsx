import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchWebRequest({ queryKey }) {
  const [_key, { webSlug, withAdminInfo }] = queryKey
  const { web } = await apiFetch(
    `/api/webs/${webSlug}?withListings=true&withAdminInfo=${withAdminInfo}`,
  )
  return web
}

export default function useWeb({ webSlug, withAdminInfo = false }) {
  const {
    data: web,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['webs', { webSlug, withAdminInfo }],
    queryFn: fetchWebRequest,
    enabled: webSlug !== undefined && webSlug !== '',
  })

  return {
    web,
    isPending,
    isError,
  }
}
