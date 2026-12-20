import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import type { Capability } from '@helpers/capabilities'

const queryKey = (userId: string) => ['user-capabilities', userId]

export default function useUserCapabilities(userId: string) {
  const queryClient = useQueryClient()

  const { data: capabilities, isPending } = useQuery({
    queryKey: queryKey(userId),
    queryFn: async () => {
      const { data } = await apiFetch<{ data: string[] }>(
        `/api/users/${userId}/capabilities`,
      )
      return data
    },
    enabled: Boolean(userId),
  })

  const { mutate: setCapability, isPending: isUpdating } = useMutation({
    mutationFn: async (change: {
      capability: Capability
      enabled: boolean
    }) => {
      const { data } = await apiFetch<{ data: string[] }>(
        `/api/users/${userId}/capabilities`,
        { method: 'PUT', json: change },
      )
      return data
    },
    onSuccess: (data) => queryClient.setQueryData(queryKey(userId), data),
  })

  return { capabilities, isPending, setCapability, isUpdating }
}
