'use client'
import { type ReactNode, Suspense } from 'react'
import { ReCaptchaProvider } from 'next-recaptcha-v3'
import { NuqsAdapter } from 'nuqs/adapters/next/app'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <NuqsAdapter>
        <ReCaptchaProvider>{children}</ReCaptchaProvider>
      </NuqsAdapter>
    </Suspense>
  )
}
