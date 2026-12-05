import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchPlatformAnalytics(period: number) {
  const { data } = await apiFetch(`/api/admin/stats/analytics?period=${period}`)
  return data
}

export default function usePlatformAnalytics({
  period = 90,
}: { period?: number } = {}) {
  const { data, isPending } = useQuery({
    queryKey: ['platformAnalytics', { period }],
    queryFn: () => fetchPlatformAnalytics(period),
    refetchOnWindowFocus: false,
  })

  return {
    analytics: data,
    isPending,
  }
}
