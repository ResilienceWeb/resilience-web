import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'
import { useAppContext } from '@store/hooks'

async function deleteListingRequest({
  slug,
  webId,
}: {
  slug: string
  webId: number | undefined
}) {
  const { listing } = await apiFetch(`/api/listings/${slug}`, {
    method: 'DELETE',
    json: { webId },
  })
  return listing
}

export default function useDeleteListing() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()

  return useMutation({
    mutationFn: deleteListingRequest,
    onSuccess: (_data, variables) => {
      captureEvent('listing-deleted', {
        listingSlug: variables.slug,
        webSlug,
      })
      void queryClient.invalidateQueries({
        queryKey: ['listings'],
      })
    },
  })
}
