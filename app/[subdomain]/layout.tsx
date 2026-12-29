import type { ReactNode } from 'react'
import type { Metadata } from 'next'
import { NuqsAdapter } from 'nuqs/adapters/react'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ subdomain: string }>
}): Promise<Metadata> {
  const { subdomain } = await params
  return { manifest: `/api/webs/${subdomain}/manifest` }
}

// Not the Next adapter: it reads useSearchParams, which on these statically
// generated pages bails the whole page out to client-side rendering. This one
// renders with no query on the server and while hydrating, then applies the
// real URL, so the page arrives as HTML.
export default function Layout({ children }: { children: ReactNode }) {
  return <NuqsAdapter>{children}</NuqsAdapter>
}
