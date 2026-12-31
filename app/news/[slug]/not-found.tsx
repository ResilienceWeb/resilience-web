import Link from 'next/link'
import Layout from '@components/layout'

export default function NotFoundPage() {
  return (
    <Layout>
      <h1>
        We couldn&apos;t find that article. Head back to the{' '}
        <Link href="/news" className="text-green-800 hover:underline">
          article list
        </Link>
        .
      </h1>
    </Layout>
  )
}

NotFoundPage.displayName = 'NotFoundPage'
