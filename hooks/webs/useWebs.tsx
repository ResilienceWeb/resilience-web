import type { Web, WebAccess, WebFeature } from '@prisma-client'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

type WebDates =
  | 'createdAt'
  | 'updatedAt'
  | 'deletedAt'
  | 'deletionScheduledAt'
  | 'deletionRemindedAt'

/** A web as JSON carries it, with its dates as strings. */
export type WebJson = Omit<Web, WebDates> & {
  createdAt: string
  updatedAt: string
  deletionScheduledAt: string | null
}

export type WebListItem = Omit<WebJson, 'contactEmail'> & {
  listings: { id: number; webId: number; updatedAt: string }[]
  /** Only sent with `withAdminInfo`. */
  features?: WebFeature[]
  /** Only sent with `withAdminInfo`, to site admins. */
  webAccess?: WebAccess[]
}

async function fetchWebsRequest(withAdminInfo: boolean) {
  const { data: webs } = await apiFetch<{ data: WebListItem[] }>(
    `/api/webs?withAdminInfo=${withAdminInfo}`,
  )
  return webs || []
}

export default function useWebs({
  withAdminInfo = false,
  enabled = true,
} = {}) {
  const {
    data: webs,
    isPending,
    isFetching,
    isError,
  } = useQuery({
    queryKey: ['webs', { withAdminInfo }],
    queryFn: () => fetchWebsRequest(withAdminInfo),
    refetchOnWindowFocus: false,
    enabled,
  })

  return {
    webs,
    isPending,
    isFetching,
    isError,
  }
}
