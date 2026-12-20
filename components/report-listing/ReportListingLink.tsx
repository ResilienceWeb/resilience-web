'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'

const ReportListingDialog = dynamic(() => import('./ReportListingDialog'), {
  ssr: false,
})

type Props = {
  webSlug: string
  listingSlug: string
  listingTitle: string
  editUrl: string
}

const ReportListingLink = (props: Props) => {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="text-sm text-gray-500 underline-offset-4 hover:text-gray-900 hover:underline"
      >
        Report this listing
      </button>
      {isOpen && (
        <ReportListingDialog {...props} onClose={() => setIsOpen(false)} />
      )}
    </>
  )
}

export default ReportListingLink
