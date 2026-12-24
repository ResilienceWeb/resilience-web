import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

type Variables = {
  webSlug: string
  reportId: number
  status: 'RESOLVED' | 'DISMISSED'
  note: string
}

export default function useCloseListingReport() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ webSlug, reportId, status, note }: Variables) =>
      apiFetch(`/api/webs/${webSlug}/reports/${reportId}`, {
        method: 'PATCH',
        json: { status, note },
      }),
    onSettled: (_data, _error, { webSlug }) =>
      queryClient.invalidateQueries({
        queryKey: ['listingReports', { webSlug }],
      }),
  })
}
