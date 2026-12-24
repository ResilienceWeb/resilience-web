'use client'
import { type ReactNode, useState } from 'react'
import DeletionScheduledBanner from '@components/admin/deletion-scheduled-banner'
import Nav from '@components/admin/nav'
import Sidebar from '@components/admin/sidebar'
import Footer from '@components/footer'

const LayoutContainer = ({ children }: { children: ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false)
  const onOpen = () => setIsOpen(true)
  const onClose = () => setIsOpen(false)

  return (
    <div className="flex">
      <Sidebar isOpen={isOpen} onClose={onClose} />
      <div className="w-full flex-1 lg:max-w-[calc(100%-239px)]">
        <Nav onOpen={onOpen} />
        {/* Starts the footer below the fold: placed at the bottom of the
            screen, it jumped down whenever a page's spinner became content. */}
        <div className="mx-4 mt-4 min-h-screen flex-1">
          <DeletionScheduledBanner />
          {children}
        </div>
        <Footer />
      </div>
    </div>
  )
}

export default LayoutContainer
