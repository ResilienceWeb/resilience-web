'use client'

import { PiCheckCircleBold, PiClockBold } from 'react-icons/pi'
import NextLink from 'next/link'
import Faq from '@components/faq'
import { Badge } from '@components/ui/badge'
import { Button } from '@components/ui/button'
import { Spinner } from '@components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@components/ui/table'
import useListingEditsForWeb from '@hooks/listings/useListingEditsForWeb'
import useListings from '@hooks/listings/useListings'
import { useAppContext } from '@store/hooks'

const faqs = [
  {
    question:
      'What is the difference between a proposed listing and a suggested edit?',
    answer:
      'A proposed listing is a new listing someone would like added to your web. A suggested edit is a change to a listing you already have.',
  },
  {
    question: 'How do I review a proposed listing?',
    answer:
      'Press Review next to it to check the details and make any changes, then approve it so it appears on your web. If you do not want it, delete it from the Listings page.',
  },
  {
    question: 'Where do suggested edits come from?',
    answer:
      'Anyone can suggest changes to a listing using the Edit listing button on its public page. The suggestions are listed here for your team to review.',
  },
  {
    question: 'How do I review a suggested edit?',
    answer:
      'Press Review next to the suggestion. You can compare the suggested changes with the current version, then accept or reject them.',
  },
  {
    question: 'Why can a listing only have one suggested edit at a time?',
    answer:
      'A listing can only have one suggestion in progress at a time, to avoid conflicting changes. Once you accept or reject the pending suggestion, people can suggest changes again.',
  },
  {
    question: 'Is the person who suggested the edit notified?',
    answer:
      'Yes — if you accept their changes, they receive an email confirmation letting them know.',
  },
]

const formatDate = (date: string) =>
  Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(date))

function EmptyState({ children }: { children: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12">
      <p className="text-muted-foreground text-center">{children}</p>
    </div>
  )
}

function ProposedListings() {
  const { listings, isPending, isError } = useListings()

  if (isPending) return <Spinner />
  if (isError) {
    return <p className="text-red-600">Failed to load proposed listings</p>
  }

  const proposedListings = (listings ?? [])
    .filter((listing) => listing.pending)
    .toSorted((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))

  if (proposedListings.length === 0) {
    return <EmptyState>No proposed listings to review</EmptyState>
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Listing</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Date</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {proposedListings.map((listing) => (
            <TableRow key={listing.id} className="hover:bg-muted/50">
              <TableCell className="font-medium">{listing.title}</TableCell>
              <TableCell>{listing.category?.label}</TableCell>
              <TableCell>{formatDate(listing.createdAt)}</TableCell>
              <TableCell className="text-right">
                <Button variant="outline" size="sm" asChild>
                  <NextLink href={`/admin/listings/${listing.slug}`}>
                    Review
                  </NextLink>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function SuggestedEdits() {
  const { selectedWebSlug } = useAppContext()
  const { listingEdits, isPending, isError } = useListingEditsForWeb(
    selectedWebSlug,
    true,
  )

  if (isPending) return <Spinner />
  if (isError) {
    return <p className="text-red-600">Failed to load suggested edits</p>
  }

  if (!listingEdits || listingEdits.length === 0) {
    return <EmptyState>No suggested edits yet</EmptyState>
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            <TableHead>Listing</TableHead>
            <TableHead>Submitted by</TableHead>
            <TableHead>Date</TableHead>
            <TableHead>Status</TableHead>
            <TableHead></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {listingEdits.map((edit) => (
            <TableRow key={edit.id} className="hover:bg-muted/50">
              <TableCell className="font-medium">
                {edit.listing?.title}
              </TableCell>
              <TableCell>
                <div className="flex flex-col">
                  <span className="font-medium">{edit.user?.name}</span>
                  <span className="text-muted-foreground text-xs">
                    {edit.user?.email}
                  </span>
                </div>
              </TableCell>
              <TableCell>{formatDate(edit.createdAt)}</TableCell>
              <TableCell>
                {edit.accepted ? (
                  <Badge
                    variant="secondary"
                    className="bg-green-100 text-green-800"
                  >
                    <PiCheckCircleBold className="h-4 w-4" />
                    Accepted
                  </Badge>
                ) : (
                  <Badge
                    variant="secondary"
                    className="bg-yellow-100 text-yellow-800"
                  >
                    <PiClockBold className="h-4 w-4" />
                    Pending
                  </Badge>
                )}
              </TableCell>
              <TableCell className="text-right">
                {!edit.accepted && edit.listing?.slug && (
                  <Button variant="outline" size="sm" asChild>
                    <NextLink
                      href={`/admin/listings/${edit.listing.slug}/edits`}
                    >
                      Review
                    </NextLink>
                  </Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export default function SuggestionsPage() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-bold">Suggestions</h1>
        <p className="mt-2 text-sm text-gray-600">
          New listings and changes proposed by the community
        </p>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Proposed listings</h2>
        <ProposedListings />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Suggested edits</h2>
        <SuggestedEdits />
      </section>

      <div className="mb-8">
        <h3 className="mb-4 text-2xl font-bold">FAQs</h3>
        <Faq content={faqs} />
      </div>
    </div>
  )
}
