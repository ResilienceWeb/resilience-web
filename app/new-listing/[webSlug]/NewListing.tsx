'use client'

import { useState } from 'react'
import { PiInfoBold } from 'react-icons/pi'
import Link from 'next/link'
import type { ListingFormData } from '@/lib/listing-form/schema'
import { ReCaptchaProvider, useReCaptcha } from 'next-recaptcha-v3'
import { toast } from 'sonner'
import { useSession } from '@auth-client'
import { getWebUrl } from '@helpers/config'
import { PLATFORM_TEAM_EMAIL } from '@helpers/listingReports'
import ListingFormSimplified from '@components/admin/listing-form/ListingFormSimplified'
import Layout from '@components/layout'
import { Button } from '@components/ui/button'
import { Spinner } from '@components/ui/spinner'
import useCategories from '@hooks/categories/useCategories'
import useCreateListing from '@hooks/listings/useCreateListing'
import useWeb from '@hooks/webs/useWeb'

export default function NewListing(props: { webSlug: string }) {
  return (
    <ReCaptchaProvider>
      <ProposeListing {...props} />
    </ReCaptchaProvider>
  )
}

function ProposeListing({ webSlug }: { webSlug: string }) {
  const { executeRecaptcha } = useReCaptcha()
  const { data: session } = useSession()
  const { web } = useWeb({ webSlug })
  const { categories, isPending: isCategoriesLoading } = useCategories({
    webSlug,
  })
  const { mutateAsync: createListing } = useCreateListing()
  const [isSubmitted, setIsSubmitted] = useState(false)

  const handleSubmit = async (data: ListingFormData) => {
    data.webId = web?.id
    data.pending = true
    data.inactive = false
    data.relations = []
    data.proposerId = session?.user.id
    // A blocked or slow script leaves no token; the server says what to do then
    data.recaptchaToken = await executeRecaptcha('listing_proposal').catch(
      () => null,
    )
    try {
      await createListing(data)
      setIsSubmitted(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (error) {
      toast.error("Couldn't send your proposal", {
        description:
          error instanceof Error && error.message
            ? error.message
            : `Please try again, or email ${PLATFORM_TEAM_EMAIL}.`,
      })
    }
  }

  if (isCategoriesLoading) {
    return (
      <Layout>
        <Spinner />
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="w-full md:max-w-[700px]">
        {isSubmitted ? (
          <>
            <h1 className="my-4 text-2xl font-bold">Thank you!</h1>
            <p>
              You have submitted your new proposed listing succesfully 🎉 <br />{' '}
              Thank you for your contribution. It will next be checked and
              hopefully approved by the admins of the{' '}
              <strong>{web?.title}</strong> web.
            </p>
            <Link href={getWebUrl(webSlug)}>
              <Button className="mt-8" variant="default">
                Go back to {web?.title} Resilience Web
              </Button>
            </Link>
          </>
        ) : (
          <>
            <h1 className="my-4 text-2xl font-bold">Propose new listing</h1>
            <p>
              You are proposing a new listing for the{' '}
              <strong>{web?.title}</strong> web.
            </p>
            <div className="my-8 overflow-hidden rounded-md shadow-md">
              <div className="flex items-start gap-3 rounded-t-md bg-blue-50 p-4 text-blue-700">
                <PiInfoBold className="h-5 w-5 shrink-0" />
                <p className="leading-relaxed">
                  Before you submit this form, please ensure that a listing for
                  the same entity doesn't already exist, and note that the
                  submission will only be approved if it is for a group that has
                  a positive contribution to the local community.
                </p>
              </div>
              <div className="bg-white">
                <ListingFormSimplified
                  categories={categories ?? []}
                  handleSubmit={handleSubmit}
                  isEditMode={false}
                  webSlug={webSlug}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}
