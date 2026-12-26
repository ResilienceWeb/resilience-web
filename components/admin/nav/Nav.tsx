'use client'

import { BsPersonCircle } from 'react-icons/bs'
import { FiChevronDown } from 'react-icons/fi'
import { RxHamburgerMenu } from 'react-icons/rx'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession, signOut } from '@auth-client'
import { captureEventAndReset } from '@helpers/posthog'
import GetInTouchButton from '@components/contact-dialog/GetInTouchButton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@components/ui/dropdown-menu'
import useWeb from '@hooks/webs/useWeb'
import { useAppContext } from '@store/hooks'
import NotificationsFeed from './NotificationsFeed'

const WebSelector = dynamic(() => import('./web-selector'))

const Nav = ({ onOpen }: { onOpen: () => void }) => {
  const { data: session } = useSession()
  const router = useRouter()
  const { selectedWebSlug } = useAppContext()
  const { web } = useWeb({ webSlug: selectedWebSlug })

  const handleSignOut = async () => {
    await signOut({
      fetchOptions: {
        onSuccess: () => {
          captureEventAndReset('user-signed-out')
          router.push('/auth/signin')
        },
      },
    })
  }

  return (
    <div className="max-w-[100vw] flex-1 border-b border-gray-200 bg-[#fafafa] px-4">
      <div className="flex h-16 items-center justify-between">
        <button
          onClick={onOpen}
          className="mr-4 rounded-md border border-gray-300 p-2 hover:bg-gray-100 lg:hidden"
          aria-label="open menu"
        >
          <RxHamburgerMenu className="h-5 w-5" />
        </button>

        <div className="flex w-full items-center justify-between">
          <div className="mr-4">
            <WebSelector />
          </div>

          <div className="flex items-center gap-2">
            <GetInTouchButton
              userEmail={session?.user?.email}
              webName={web?.title}
            />
            <NotificationsFeed />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                {/* CSS picks the variant: the server can't know the width,
                    and choosing in JS failed hydration on phones. */}
                <button className="flex items-center gap-1 rounded-full text-gray-600 hover:text-gray-900 md:gap-2 md:px-2 md:py-1 md:text-gray-700">
                  <BsPersonCircle className="h-8 w-8 md:hidden" />
                  <span className="sr-only md:hidden">Account menu</span>
                  <div className="hidden flex-col items-end text-left leading-tight md:flex">
                    {session?.user?.name && (
                      <span className="text-sm font-semibold">
                        {session?.user?.name}
                      </span>
                    )}
                    {session?.user?.email && (
                      <span className="text-xs text-gray-600">
                        {session.user.email}
                      </span>
                    )}
                  </div>
                  <FiChevronDown className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem asChild>
                  <Link href="/admin/user-settings">User settings</Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleSignOut}>
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Nav
