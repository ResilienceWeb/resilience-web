'use client'

import { use, useState } from 'react'
import { HiArrowLeft } from 'react-icons/hi'
import { HiOutlineClipboard, HiOutlineClipboardCheck } from 'react-icons/hi'
import { useRouter } from 'next/navigation'
import type { WebAccess } from '@prisma-client'
import { ExternalLink } from 'lucide-react'
import { toast } from 'sonner'
import { getWebUrl, REMOTE_HOSTNAME } from '@helpers/config'
import AnalyticsSummary from '@components/admin/analytics-summary/AnalyticsSummary'
import DeleteConfirmationDialog from '@components/admin/delete-confirmation-dialog'
import WebAccessTable from '@components/admin/web-access-table'
import WebFeatures from '@components/admin/web-features'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@components/ui/accordion'
import { Badge } from '@components/ui/badge'
import { Button } from '@components/ui/button'
import { Spinner } from '@components/ui/spinner'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@components/ui/tabs'
import useWebAccessForWeb from '@hooks/web-access/useWebAccessForWeb'
import useDeleteWeb, { type DeleteWebReason } from '@hooks/webs/useDeleteWeb'
import usePublishWeb from '@hooks/webs/usePublishWeb'
import useUnpublishWeb from '@hooks/webs/useUnpublishWeb'
import useWeb from '@hooks/webs/useWeb'
import { useAppContext } from '@store/hooks'

export default function WebDashboardPage({
  params,
}: {
  params: Promise<{ webSlug: string }>
}) {
  const { webSlug } = use(params)
  const router = useRouter()
  const { setSelectedWebSlug } = useAppContext()
  const { web, isPending: isLoadingWeb } = useWeb({
    webSlug,
    withAdminInfo: true,
  })
  const { invites } = useWebAccessForWeb(webSlug)
  const { mutate: publishWeb, isPending: isPublishingWeb } =
    usePublishWeb(webSlug)
  const { mutate: unpublishWeb, isPending: isUnpublishingWeb } =
    useUnpublishWeb(webSlug)
  const { mutate: deleteWeb, isPending: isDeletingWeb } = useDeleteWeb(webSlug)
  const [copied, setCopied] = useState(false)
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false)
  const [isNotAPlaceDialogOpen, setIsNotAPlaceDialogOpen] = useState(false)

  const goBack = () => {
    router.back()
  }

  const handleOpenAdminView = () => {
    setSelectedWebSlug(webSlug)
    router.push('/admin')
  }

  const mailToEmails = (() => {
    if (!web || !web.webAccess) {
      return []
    }

    const emails = web.webAccess
      .map((wa: WebAccess) => wa.email)
      .filter(Boolean)

    return emails.join(',')
  })()

  const listingEmails = (() => {
    if (!web || !web.listings) {
      return []
    }

    const emails = web.listings.flatMap(({ email }) => (email ? [email] : []))
    return [...new Set(emails)].toSorted((a, b) => a.localeCompare(b))
  })()

  const listingStats = (() => {
    if (!web || !web.listings || web.listings.length === 0) {
      return null
    }

    const totalListings = web.listings.length
    const withImages = web.listings.filter((listing) => listing.image).length
    const withLocation = web.listings.filter(
      (listing) => listing.location?.latitude && listing.location?.longitude,
    ).length

    return {
      totalListings,
      withImages,
      withLocation,
      withImagesPercent: Math.round((withImages / totalListings) * 100),
      withLocationPercent: Math.round((withLocation / totalListings) * 100),
    }
  })()

  const handleCopyEmails = () => {
    const emailsText = listingEmails.join(';')
    navigator.clipboard
      .writeText(emailsText)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
        return true
      })
      .catch((error) => {
        console.error('Failed to copy emails:', error)
        return false
      })
  }

  const handleDeleteWeb = (reason?: DeleteWebReason) => {
    deleteWeb(reason, {
      onSuccess: () => {
        toast.success(
          reason ? 'Web deleted and its team emailed' : 'Web deleted',
        )
        router.push('/admin/manage-webs')
      },
      onError: (error) => {
        toast.error(error.message)
      },
    })
    setIsDeleteDialogOpen(false)
    setIsNotAPlaceDialogOpen(false)
  }

  if (isLoadingWeb || !web) {
    return <Spinner />
  }

  return (
    <div className="flex flex-col gap-2">
      <button
        className="mb-2 ml-2 flex w-fit items-center gap-2 text-gray-700 hover:text-gray-900"
        onClick={goBack}
      >
        <HiArrowLeft className="h-4 w-4" />
        Back to list
      </button>

      <div className="flex items-center justify-between">
        <div className="self-start">
          <h1 className="text-3xl font-bold tracking-tight">
            {web.title} Resilience Web
          </h1>
          <a
            href={getWebUrl(web.slug)}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary w-fit font-semibold hover:underline"
          >
            {`${web.slug}.${REMOTE_HOSTNAME}`}
          </a>
          <p className="text-muted-foreground">
            <span className="text-foreground font-semibold">
              {web.listings.length}
            </span>{' '}
            listings
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3 gap-1"
            onClick={handleOpenAdminView}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open admin view
          </Button>
        </div>
        {web.published ? (
          <div className="flex flex-col items-end gap-4">
            <Badge className="bg-green-100 text-green-800 text-lg hover:bg-green-100">
              Published
            </Badge>
            <Button
              variant="outline"
              size="sm"
              onClick={() => unpublishWeb()}
              disabled={isUnpublishingWeb}
            >
              {isUnpublishingWeb ? <Spinner /> : null}
              Unpublish
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <Badge variant="secondary" className="text-lg">
              Private
            </Badge>
            <Button onClick={() => publishWeb()} disabled={isPublishingWeb}>
              {isPublishingWeb ? <Spinner /> : null}
              Publish now 🚀
            </Button>
          </div>
        )}
      </div>

      <Tabs defaultValue="overview" className="mt-6">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="flex flex-col gap-2">
          {listingStats && (
            <div className="mt-4 flex flex-col gap-2">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded border border-gray-200 bg-white p-3">
                  <div className="text-lg font-medium">
                    Listings with images
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-2xl font-bold">
                      {listingStats.withImagesPercent}%
                    </span>
                    <span className="text-muted-foreground text-sm">
                      ({listingStats.withImages} of {listingStats.totalListings}
                      )
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="bg-primary h-full"
                      style={{ width: `${listingStats.withImagesPercent}%` }}
                    ></div>
                  </div>
                </div>
                <div className="rounded border border-gray-200 bg-white p-3">
                  <div className="text-lg font-medium">
                    Listings with locations
                  </div>
                  <div className="flex items-end gap-2">
                    <span className="text-2xl font-bold">
                      {listingStats.withLocationPercent}%
                    </span>
                    <span className="text-muted-foreground text-sm">
                      ({listingStats.withLocation} of{' '}
                      {listingStats.totalListings})
                    </span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="bg-primary h-full"
                      style={{ width: `${listingStats.withLocationPercent}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="mt-6">
            <WebFeatures key={web.id} web={web} />
          </div>

          {(!!web.webAccess?.length || invites?.length > 0) && (
            <div className="mt-4 flex flex-col gap-2">
              <h2 className="text-lg font-bold">Team</h2>
              <WebAccessTable
                webAccess={web.webAccess ?? []}
                invites={invites}
                webId={web.id}
                isInAdminSection
              />
              <Button variant="outline" asChild className="self-start">
                <a href={`mailto:${mailToEmails}`}>
                  Send email to owners and editors
                </a>
              </Button>
            </div>
          )}

          {listingEmails.length > 0 && (
            <div className="mt-4 flex flex-col gap-2">
              <Accordion type="single" collapsible className="w-full">
                <AccordionItem value="contact-emails">
                  <AccordionTrigger className="py-2">
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-bold">Contact emails</h2>
                      <Badge variant="outline" className="ml-2">
                        {listingEmails.length}
                      </Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="mt-2 rounded-lg bg-gray-50 p-3">
                      <div className="mb-3 flex items-center justify-between">
                        <div className="text-muted-foreground text-sm">
                          In case we want to send an email to all the contact
                          emails from a particular web
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleCopyEmails}
                          className="flex items-center gap-1"
                        >
                          {copied ? (
                            <>
                              <HiOutlineClipboardCheck className="h-4 w-4" />
                              <span>Copied!</span>
                            </>
                          ) : (
                            <>
                              <HiOutlineClipboard className="h-4 w-4" />
                              <span>Copy to clipboard</span>
                            </>
                          )}
                        </Button>
                      </div>
                      <div className="rounded border border-gray-200 bg-white p-2 text-sm break-all">
                        {listingEmails.join('; ')}
                      </div>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </div>
          )}

          <div className="my-8 border-t border-gray-200 pt-6">
            <h2 className="text-2xl font-bold text-destructive mb-2">Delete</h2>
            <p className="text-muted-foreground mb-4">
              Note that this is a soft delete. This will mark the web as deleted
              but the web is still recoverable in case this was a mistake.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="destructive"
                onClick={() => setIsDeleteDialogOpen(true)}
                disabled={isDeletingWeb}
              >
                {isDeletingWeb ? <Spinner /> : null}
                Delete Web
              </Button>
              {!!web.webAccess?.length && (
                <Button
                  variant="outline"
                  onClick={() => setIsNotAPlaceDialogOpen(true)}
                  disabled={isDeletingWeb}
                >
                  Not a place: delete and email team
                </Button>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="mt-4">
          <AnalyticsSummary webSlug={webSlug} />
        </TabsContent>
      </Tabs>

      <DeleteConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onClose={() => setIsDeleteDialogOpen(false)}
        handleRemove={() => handleDeleteWeb()}
        description={`Are you sure you want to delete the "${web.title}" web? This action is reversible, but the web will not be visible or accessible anywhere.`}
        titleLabel="Delete Web"
        buttonLabel="Delete Web"
      />

      <DeleteConfirmationDialog
        isOpen={isNotAPlaceDialogOpen}
        onClose={() => setIsNotAPlaceDialogOpen(false)}
        handleRemove={() => handleDeleteWeb('not-a-place')}
        description={`This deletes the "${web.title}" web and emails ${web.webAccess?.map(({ email }) => email).join(', ')} to explain that webs are for whole places, and how to add their organisation as a listing instead.`}
        titleLabel="Delete web and email its team"
        buttonLabel="Delete and send email"
      />
    </div>
  )
}
