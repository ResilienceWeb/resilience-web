import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

type Analytics = {
  web: Record<string, number>
  listings: {
    listingId: number
    title: string
    views: number
    actionClicks: number
  }[]
  daily: {
    date: string
    webVisits: number
    listingViews: number
    actionClicks: number
  }[]
}

async function fetchAnalytics(webSlug: string, period: number) {
  const { data } = await apiFetch<{ data: Analytics }>(
    `/api/analytics/listings?webSlug=${webSlug}&period=${period}`,
  )
  return data
}

export default function useAnalytics({
  webSlug: webSlugOverride,
  period = 30,
}: {
  webSlug?: string
  period?: number
} = {}) {
  const { selectedWebSlug } = useAppContext()
  const webSlug = webSlugOverride ?? selectedWebSlug

  const { data, isPending } = useQuery({
    queryKey: ['analytics', { webSlug, period }],
    queryFn: webSlug ? () => fetchAnalytics(webSlug, period) : skipToken,
    refetchOnWindowFocus: false,
  })

  return {
    analytics: data,
    isPending,
  }
}
