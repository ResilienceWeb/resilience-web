'use client'

import { useState } from 'react'
import { MdOutlineQuestionMark } from 'react-icons/md'
import dynamic from 'next/dynamic'
import { Button } from '@components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@components/ui/tooltip'

const ContactDialog = dynamic(() => import('./ContactDialog'), { ssr: false })

const warmContactDialog = () => {
  void import('./ContactDialog')
}

const GetInTouchButton = ({
  userEmail,
  webName,
}: {
  userEmail?: string
  webName?: string
}) => {
  const [isContactDialogOpen, setIsContactDialogOpen] = useState(false)

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          {/* CSS picks the icon or the label: the server can't know the screen
              width, and choosing in JS made phones fail hydration. */}
          <Button
            variant="outline"
            className="max-md:w-9 max-md:px-0 max-md:text-xl"
            onPointerEnter={warmContactDialog}
            onFocus={warmContactDialog}
            onClick={() => setIsContactDialogOpen(true)}
          >
            <MdOutlineQuestionMark className="h-5 w-5 md:hidden" />
            <span className="max-md:sr-only">Help & feedback</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>
            Questions or feedback about the Resilience Web platform? Contact the
            team here
          </p>
        </TooltipContent>
      </Tooltip>

      {isContactDialogOpen && (
        <ContactDialog
          isOpen
          onClose={() => setIsContactDialogOpen(false)}
          userEmail={userEmail}
          webName={webName}
        />
      )}
    </>
  )
}

export default GetInTouchButton
