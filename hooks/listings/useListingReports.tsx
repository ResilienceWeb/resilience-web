import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

export type ListingReport = {
  id: number
  createdAt: string
  reason: string
  details: string | null
  reporterEmail: string | null
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED'
  closedAt: string | null
  closingNote: string | null
  closedBy: { name: string | null; email: string | null } | null
  listing: { id: number; title: string; slug: string | null }
}

export default function useListingReports(webSlug: string | undefined) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['listingReports', { webSlug }],
    queryFn: async () => {
      const { reports } = await apiFetch<{ reports: ListingReport[] }>(
        `/api/webs/${webSlug}/reports`,
      )
      return reports
    },
    enabled: Boolean(webSlug),
  })

  return { reports: data, isPending, isError }
}
