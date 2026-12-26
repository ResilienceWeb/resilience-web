'use client'
import { type ReactNode, useEffect } from 'react'
import * as Sentry from '@sentry/nextjs'
import { NuqsAdapter } from 'nuqs/adapters/next/app'
import { loadPostHog } from '@helpers/posthog'
import StoreProvider from '@store/StoreProvider'

export default function Providers({
  children,
  userId,
}: {
  children: ReactNode
  userId: string
}) {
  useEffect(() => {
    // Cookieless mode keeps the identity in memory only, so it has to be set
    // again on every page load rather than once at sign-in. The user id alone
    // is enough to join events up; their email stays out of both services.
    if (process.env.NODE_ENV !== 'production') return
    Sentry.setUser({ id: userId })
    void loadPostHog().then((posthog) => posthog?.identify(userId))
  }, [userId])

  return (
    <NuqsAdapter>
      <StoreProvider>{children}</StoreProvider>
    </NuqsAdapter>
  )
}
