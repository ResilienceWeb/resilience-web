import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function fetchUserSignups(period: number) {
  const { data } = await apiFetch(
    `/api/admin/stats/user-signups?period=${period}`,
  )
  return data
}

export default function useUserSignups({
  period = 90,
}: { period?: number } = {}) {
  const { data, isPending } = useQuery({
    queryKey: ['userSignups', { period }],
    queryFn: () => fetchUserSignups(period),
    refetchOnWindowFocus: false,
  })

  return {
    signups: data,
    isPending,
  }
}
