'use client'

import { useState } from 'react'
import NextLink from 'next/link'
import { toast } from 'sonner'
import { reasonLabel } from '@helpers/listingReports'
import Faq from '@components/faq'
import { Badge } from '@components/ui/badge'
import { Button } from '@components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog'
import { Label } from '@components/ui/label'
import { Spinner } from '@components/ui/spinner'
import { Textarea } from '@components/ui/textarea'
import useCloseListingReport from '@hooks/listings/useCloseListingReport'
import useListingReports, {
  type ListingReport,
} from '@hooks/listings/useListingReports'
import { useAppContext } from '@store/hooks'

const faqs = [
  {
    question: 'Where do reports come from?',
    answer:
      'Anyone can report a listing with the "Report this listing" link on its public page, whether or not they are signed in. Reports made from this web come to its team.',
  },
  {
    question: 'Does a report change the listing?',
    answer:
      'No. However many reports a listing gets, nothing is hidden or removed until someone on the team decides to. If the listing needs changing, edit it as usual, then mark the report as resolved.',
  },
  {
    question: 'What is the difference between resolving and dismissing?',
    answer:
      'Resolve a report when you acted on it, and dismiss it when nothing needed doing. Either way you can add a note.',
  },
  {
    question: 'Is the person who reported it told?',
    answer:
      'Only if they left an email address. They hear back when a report is resolved, and when it is dismissed only if you wrote a note, which is included in the email.',
  },
  {
    question: 'Who else sees reports?',
    answer:
      'Removal requests and reports of harmful content also go to the Resilience Web team. Reports left open for more than two weeks are flagged to them as well.',
  },
]

const formatDate = (date: string) =>
  Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' }).format(new Date(date))

type ListingGroup = {
  listing: ListingReport['listing']
  reports: ListingReport[]
  openCount: number
}

/** One group per listing, the ones with open reports first. */
function groupByListing(reports: ListingReport[]): ListingGroup[] {
  const groups = new Map<number, ListingGroup>()
  for (const report of reports) {
    const group = groups.get(report.listing.id) ?? {
      listing: report.listing,
      reports: [],
      openCount: 0,
    }
    group.reports.push(report)
    if (report.status === 'OPEN') group.openCount++
    groups.set(report.listing.id, group)
  }
  return [...groups.values()]
    .map((group) => ({
      ...group,
      reports: group.reports.toSorted(
        (a, b) => Number(b.status === 'OPEN') - Number(a.status === 'OPEN'),
      ),
    }))
    .toSorted((a, b) => Number(b.openCount > 0) - Number(a.openCount > 0))
}

type Closing = { report: ListingReport; status: 'RESOLVED' | 'DISMISSED' }

function whoHearsBack({ report, status }: Closing) {
  if (!report.reporterEmail) {
    return "They didn't leave an email address, so they won't hear back."
  }
  return status === 'RESOLVED'
    ? "They'll get an email saying it has been dealt with, including your note."
    : "If you write a note, they'll get it by email. Otherwise they won't hear back."
}

function CloseReportDialog({
  closing,
  webSlug,
  onClose,
}: {
  closing: Closing
  webSlug: string
  onClose: () => void
}) {
  const [note, setNote] = useState('')
  const { mutate, isPending } = useCloseListingReport()
  const verb = closing.status === 'RESOLVED' ? 'Resolve' : 'Dismiss'

  const submit = () =>
    mutate(
      { webSlug, reportId: closing.report.id, status: closing.status, note },
      {
        onSuccess: onClose,
        onError: (error) =>
          toast.error("Couldn't close the report", {
            description: error.message,
          }),
      },
    )

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{verb} report</DialogTitle>
          <DialogDescription>{whoHearsBack(closing)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="closing-note">Note (optional)</Label>
          <Textarea
            id="closing-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={isPending}>
            {verb}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function StatusBadge({ status }: { status: ListingReport['status'] }) {
  if (status === 'OPEN') {
    return (
      <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
        Open
      </Badge>
    )
  }
  return (
    <Badge
      variant="secondary"
      className={
        status === 'RESOLVED'
          ? 'bg-green-100 text-green-800'
          : 'bg-gray-100 text-gray-700'
      }
    >
      {status === 'RESOLVED' ? 'Resolved' : 'Dismissed'}
    </Badge>
  )
}

function ReportItem({
  report,
  onClose,
}: {
  report: ListingReport
  onClose: (status: Closing['status']) => void
}) {
  return (
    <li className="flex flex-col gap-2 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">{reasonLabel(report.reason)}</span>
        <StatusBadge status={report.status} />
        <span className="text-muted-foreground text-sm">
          {formatDate(report.createdAt)}
        </span>
      </div>
      {report.details && (
        <p className="text-sm whitespace-pre-line">{report.details}</p>
      )}
      <p className="text-muted-foreground text-sm">
        {report.reporterEmail ? (
          <>
            From{' '}
            <a href={`mailto:${report.reporterEmail}`} className="underline">
              {report.reporterEmail}
            </a>
          </>
        ) : (
          'No email left'
        )}
      </p>
      {report.status === 'OPEN' ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => onClose('RESOLVED')}>
            Resolve
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onClose('DISMISSED')}
          >
            Dismiss
          </Button>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          {report.status === 'RESOLVED' ? 'Resolved' : 'Dismissed'}
          {report.closedBy?.name ? ` by ${report.closedBy.name}` : ''}
          {report.closedAt ? ` on ${formatDate(report.closedAt)}` : ''}
          {report.closingNote ? `: ${report.closingNote}` : ''}
        </p>
      )}
    </li>
  )
}

export default function ReportsPage() {
  const { selectedWebSlug } = useAppContext()
  const { reports, isPending, isError } = useListingReports(selectedWebSlug)
  const [closing, setClosing] = useState<Closing | null>(null)

  if (isPending) {
    return <Spinner />
  }

  const groups = groupByListing(reports ?? [])

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="mt-2 text-sm text-gray-600">
          Problems visitors have reported with this web's listings
        </p>
      </div>

      {isError ? (
        <p className="text-red-600">Failed to load reports</p>
      ) : groups.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-12">
          <p className="text-muted-foreground text-center">No reports yet</p>
        </div>
      ) : (
        groups.map((group) => (
          <section
            key={group.listing.id}
            aria-label={group.listing.title}
            className="overflow-hidden rounded-lg border"
          >
            <header className="bg-muted/50 flex items-center justify-between gap-2 px-4 py-3">
              <h2 className="font-semibold">
                {group.listing.slug ? (
                  <NextLink
                    href={`/admin/listings/${group.listing.slug}`}
                    className="hover:underline"
                  >
                    {group.listing.title}
                  </NextLink>
                ) : (
                  group.listing.title
                )}
              </h2>
              <span className="text-muted-foreground text-sm">
                {group.openCount > 0 ? `${group.openCount} open` : 'All closed'}
              </span>
            </header>
            <ul className="divide-y">
              {group.reports.map((report) => (
                <ReportItem
                  key={report.id}
                  report={report}
                  onClose={(status) => setClosing({ report, status })}
                />
              ))}
            </ul>
          </section>
        ))
      )}

      {closing && selectedWebSlug && (
        <CloseReportDialog
          closing={closing}
          webSlug={selectedWebSlug}
          onClose={() => setClosing(null)}
        />
      )}

      <div className="mt-8 mb-8">
        <h3 className="mb-4 text-2xl font-bold">FAQs</h3>
        <Faq content={faqs} />
      </div>
    </div>
  )
}
