'use client'
import { Alert, AlertDescription, AlertTitle } from '@components/ui/alert'
import useAllowedWebs from '@hooks/webs/useAllowedWebs'
import { useAppContext } from '@store/hooks'

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

const DeletionScheduledBanner = () => {
  const { selectedWebSlug } = useAppContext()
  const { myWebs, allowedWebs } = useAllowedWebs()

  const myWeb = myWebs?.find((web) => web.slug === selectedWebSlug)
  const web = myWeb ?? allowedWebs?.find((w) => w.slug === selectedWebSlug)
  if (!web?.deletionScheduledAt) return null

  return (
    <Alert variant="destructive" className="mb-4">
      <AlertTitle>
        {web.title} is scheduled for deletion on{' '}
        {formatDate(web.deletionScheduledAt)}
      </AlertTitle>
      <AlertDescription>
        {myWeb
          ? 'Nobody on its team had used it for 6 months. Signing in counts as using it, so it will be kept: there is nothing else you need to do.'
          : 'Nobody on its team has used it for 6 months. It will be kept if anyone on its team signs in or makes a change.'}
      </AlertDescription>
    </Alert>
  )
}

export default DeletionScheduledBanner
