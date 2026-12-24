import type { ReactNode } from 'react'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import {
  QueryClient,
  dehydrate,
  HydrationBoundary,
} from '@tanstack/react-query'
import { getSessionSafe } from '@auth'
import LayoutContainer from '@components/admin/layout-container'
import { getUserAllWebAccess } from '@db/webAccessRepository'
import Providers from './providers'

export const metadata: Metadata = {
  title: 'Admin | Resilience Web',
  description:
    'A web of connections, showing local groups working to co-create a more socially and environmentally just city.',
  openGraph: {
    title: 'Resilience Web',
  },
}

// Round-trip through JSON so the hydrated data matches what `/api/web-access`
// returns when the client refetches: dates as strings, not Date objects.
async function getMyWebAccess(email: string) {
  const webAccess = await getUserAllWebAccess(email)
  return JSON.parse(JSON.stringify(webAccess))
}

export default async function Layout({ children }: { children: ReactNode }) {
  const session = await getSessionSafe(await headers())
  if (!session) {
    redirect('/auth/signin')
  }

  const queryClient = new QueryClient()
  // The key must match the one useMyWebAccess reads on the client, which has no email in it.
  // eslint-disable-next-line @tanstack/query/exhaustive-deps
  await queryClient.prefetchQuery({
    queryKey: ['my-web-access'],
    queryFn: () => getMyWebAccess(session.user.email),
  })

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Providers userId={session.user.id}>
        <LayoutContainer>
          <Suspense>{children}</Suspense>
        </LayoutContainer>
      </Providers>
    </HydrationBoundary>
  )
}
