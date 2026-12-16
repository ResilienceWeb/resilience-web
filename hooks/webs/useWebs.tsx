import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchWebsRequest({ queryKey }) {
  const [_key, { withAdminInfo }] = queryKey
  const { data: webs } = await apiFetch(
    `/api/webs?withListings=true&withAdminInfo=${withAdminInfo}`,
  )
  return webs || []
}

export default function useWebs({
  withAdminInfo = false,
  enabled = true,
} = {}) {
  const {
    data: webs,
    isPending,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ['webs', { withAdminInfo }],
    queryFn: fetchWebsRequest,
    refetchOnWindowFocus: false,
    enabled,
  })

  return {
    webs,
    isPending,
    isFetching,
    isError,
  }
}
