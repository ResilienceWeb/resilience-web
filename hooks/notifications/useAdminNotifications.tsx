import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

export type AdminNotification = {
  id: number
  title: string
  body: string
  url: string | null
  urlLabel: string | null
  severity: 'info' | 'warning' | 'critical'
  audience: 'ALL' | 'ADMINS' | 'WEB'
  targetWebIds: number[]
  publishAt: string | null
  expiresAt: string | null
  createdAt: string
  createdBy: { name: string | null; email: string | null } | null
  seenCount: number
  clickedCount: number
  audienceSize: number
}

export type NotificationPayload = {
  title: string
  body: string
  url?: string
  urlLabel?: string
  severity: 'info' | 'warning' | 'critical'
  audience: 'ALL' | 'ADMINS' | 'WEB'
  targetWebIds?: number[]
  publishAt?: string | null
  expiresAt?: string | null
}

const QUERY_KEY = ['admin', 'notifications']

async function fetchAdminNotifications(): Promise<AdminNotification[]> {
  const { notifications } = await apiFetch('/api/admin/notifications')
  return notifications ?? []
}

export function useAdminNotifications() {
  const { data, isPending, isError } = useQuery({
    queryKey: QUERY_KEY,
    queryFn: fetchAdminNotifications,
  })

  return { notifications: data ?? [], isPending, isError }
}

export function useCreateNotification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: NotificationPayload) =>
      apiFetch('/api/admin/notifications', { method: 'POST', json: payload }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useUpdateNotification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...payload }: NotificationPayload & { id: number }) =>
      apiFetch(`/api/admin/notifications/${id}`, {
        method: 'PATCH',
        json: payload,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteNotification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/admin/notifications/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}
