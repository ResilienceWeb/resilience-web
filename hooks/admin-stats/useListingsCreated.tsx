import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchListingsCreated(period: number) {
  const { data } = await apiFetch(
    `/api/admin/stats/listings-created?period=${period}`,
  )
  return data
}

export default function useListingsCreated({
  period = 90,
}: { period?: number } = {}) {
  const { data, isPending } = useQuery({
    queryKey: ['listingsCreated', { period }],
    queryFn: () => fetchListingsCreated(period),
    refetchOnWindowFocus: false,
  })

  return {
    listingsCreated: data,
    isPending,
  }
}
