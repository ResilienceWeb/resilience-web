import { useQuery } from '@tanstack/react-query'
import { useSession } from '@auth-client'
import { apiFetch } from '@helpers/api'

export type NotificationItem = {
  id: number
  title: string
  body: string
  url: string | null
  urlLabel: string | null
  severity: 'info' | 'warning' | 'critical'
  createdAt: string
  seenAt: string | null
  clickedAt: string | null
}

async function fetchNotifications(): Promise<NotificationItem[]> {
  const { items } = await apiFetch('/api/notifications')
  return items ?? []
}

export default function useNotifications() {
  const { data: session } = useSession()

  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
    enabled: Boolean(session),
    staleTime: 30_000,
  })

  const items = data ?? []
  const unreadCount = items.filter((n) => !n.seenAt).length

  return {
    items,
    unreadCount,
    isPending,
    isError,
    error,
    refetch,
  }
}
