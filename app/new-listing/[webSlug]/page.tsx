import type { Metadata } from 'next'
import NewListing from './NewListing'

export const metadata: Metadata = {
  title: 'New Listing | Resilience Web',
  openGraph: {
    title: 'New Listing | Resilience Web',
  },
}

type PageProps = { params: Promise<{ webSlug: string }> }

export default async function NewListingPage(props: PageProps) {
  const { webSlug } = await props.params

  return <NewListing webSlug={webSlug} />
}
