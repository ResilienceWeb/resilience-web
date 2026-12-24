import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionSafe } from '@auth'
import { REMOTE_URL } from '@helpers/config'

export const metadata: Metadata = {
  title: 'Propose Listing | Resilience Web',
  openGraph: {
    title: 'Propose Listing | Resilience Web',
  },
}

export default async function Layout(props: {
  children: ReactNode
  params: Promise<{ webSlug: string }>
}) {
  const params = await props.params

  const { children } = props

  const session = await getSessionSafe(await headers())
  if (!session) {
    redirect(
      `${REMOTE_URL}/auth/signin?redirectTo=${`/new-listing/${params.webSlug}`}`,
    )
  }

  return children
}
