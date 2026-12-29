import Link from 'next/link'
import Layout from '@components/layout'
import SignupForm from '@components/signup-form'

const title = 'Newsletter | Resilience Web'
const description =
  'Join the Resilience Web mailing list for news, new features and ways to get involved.'
const url = 'https://www.resilienceweb.org.uk/newsletter'

export const metadata = {
  title,
  description,
  openGraph: { title, description, url },
  alternates: { canonical: url },
}

export default function NewsletterPage() {
  return (
    <Layout>
      <div className="mb-8 w-full max-w-[750px] px-2">
        <h1 className="mt-4 mb-4 text-3xl font-bold">
          Subscribe to our newsletter
        </h1>
        <p className="mb-6 text-lg">
          Hear about what's new at Resilience Web, including new features and
          ways to get involved.
        </p>
        <SignupForm />
        <p className="mt-6 text-sm text-gray-600">
          You can unsubscribe at any time. Read our{' '}
          <Link href="/privacy-policy" className="underline">
            privacy policy
          </Link>{' '}
          to see how we look after your details.
        </p>
      </div>
    </Layout>
  )
}
