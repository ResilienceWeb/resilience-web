import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchAdminStats() {
  const { data } = await apiFetch('/api/admin/stats')
  return data
}

export default function useAdminStats() {
  const { data, isPending } = useQuery({
    queryKey: ['adminStats'],
    queryFn: fetchAdminStats,
    refetchOnWindowFocus: false,
  })

  return {
    stats: data,
    isPending,
  }
}
