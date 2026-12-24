import type { User, WebAccess, WebFeature, WebLocation } from '@prisma-client'
import { skipToken, useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import type { WebJson } from './useWebs'

type WebDetail = WebJson & {
  listings: {
    id: number
    slug: string
    title: string
    email: string | null
    image: string | null
    location: { latitude: number | null; longitude: number | null } | null
  }[]
  features: WebFeature[]
  relations: Omit<WebJson, 'contactEmail'>[]
  location: WebLocation | null
  /** Only sent with `withAdminInfo`, to people who can edit the web. */
  webAccess?: (WebAccess & { user: Pick<User, 'id' | 'name' | 'role'> })[]
}

async function fetchWebRequest(webSlug: string, withAdminInfo: boolean) {
  const { web } = await apiFetch<{ web: WebDetail }>(
    `/api/webs/${webSlug}?withListings=true&withAdminInfo=${withAdminInfo}`,
  )
  return web
}

export default function useWeb({
  webSlug,
  withAdminInfo = false,
}: {
  webSlug?: string
  withAdminInfo?: boolean
}) {
  const {
    data: web,
    isPending,
    isError,
  } = useQuery({
    queryKey: ['webs', { webSlug, withAdminInfo }],
    queryFn: webSlug
      ? () => fetchWebRequest(webSlug, withAdminInfo)
      : skipToken,
  })

  return {
    web,
    isPending,
    isError,
  }
}
