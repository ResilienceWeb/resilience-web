import type { ReactNode } from 'react'
import { NuqsAdapter } from 'nuqs/adapters/react'

// Not the Next adapter: it reads useSearchParams, which on these statically
// generated pages bails the whole page out to client-side rendering. This one
// renders with no query on the server and while hydrating, then applies the
// real URL, so the page arrives as HTML.
export default function Layout({ children }: { children: ReactNode }) {
  return <NuqsAdapter>{children}</NuqsAdapter>
}
