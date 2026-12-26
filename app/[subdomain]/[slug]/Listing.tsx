'use client'
import Layout from '@components/layout'
import ListingDisplay from '@components/listing'
import type { ListingProps } from '@components/listing/Listing'

export default function Listing({
  listing,
}: {
  listing: ListingProps['listing']
}) {
  return (
    <Layout>
      <ListingDisplay listing={listing} categories={listing.web?.categories} />
    </Layout>
  )
}
