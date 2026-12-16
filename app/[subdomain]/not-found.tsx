import Link from 'next/link'
import { REMOTE_URL } from '@helpers/config'
import NotFoundLayout from './NotFoundLayout'

export default function NotFoundPage() {
  return (
    <NotFoundLayout>
      <h1>
        We couldn&apos;t find a Web at that address. Head back to the homepage{' '}
        <Link href={REMOTE_URL} className="text-green-800 hover:underline">
          here
        </Link>
        .
      </h1>
    </NotFoundLayout>
  )
}

NotFoundPage.displayName = 'NotFoundPage'
