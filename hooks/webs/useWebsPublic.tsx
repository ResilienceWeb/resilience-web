import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchWebsRequest() {
  const { data: webs } = await apiFetch(
    '/api/webs?withListings=true&published=true',
  )
  return webs || []
}

export default function useWebsPublic() {
  const {
    data: webs,
    isPending,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ['webs', { public: true }],
    queryFn: fetchWebsRequest,
    refetchOnWindowFocus: false,
  })

  return {
    webs,
    isPending,
    isFetching,
    isError,
  }
}
