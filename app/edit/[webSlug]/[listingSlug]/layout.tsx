import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionSafe } from '@auth'
import { REMOTE_URL } from '@helpers/config'

export const metadata: Metadata = {
  title: 'Edit Listing | Resilience Web',
  openGraph: {
    title: 'Edit Listing | Resilience Web',
  },
}

export default async function Layout(props: {
  children: ReactNode
  params: Promise<{ webSlug: string; listingSlug: string }>
}) {
  const params = await props.params

  const { children } = props

  // Guard against invalid URLs (e.g., bots hitting /edit/undefined/some-listing)
  if (!params.webSlug || params.webSlug === 'undefined') {
    redirect(REMOTE_URL)
  }

  const session = await getSessionSafe(await headers())

  if (!session) {
    redirect(
      `${REMOTE_URL}/auth/signin?redirectTo=${`/edit/${params.webSlug}/${params.listingSlug}`}`,
    )
  }

  return children
}
