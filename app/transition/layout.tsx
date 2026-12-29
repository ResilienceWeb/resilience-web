'use client'
import type { ReactNode } from 'react'
import { ReCaptchaProvider } from 'next-recaptcha-v3'
import { NuqsAdapter } from 'nuqs/adapters/react'

// Not the Next adapter, for the reason given in app/[subdomain]/layout.tsx.
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <NuqsAdapter>
      <ReCaptchaProvider>{children}</ReCaptchaProvider>
    </NuqsAdapter>
  )
}
