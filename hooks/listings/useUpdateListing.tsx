import type { ListingFormData } from '@/lib/listing-form/schema'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'
import { useAppContext } from '@store/hooks'

async function updateListingRequest(listingData: ListingFormData) {
  const formData = new FormData()
  Object.keys(listingData).forEach((key) => {
    if (key === 'socials' || key === 'actions') {
      formData.append(key, JSON.stringify(listingData[key]))
    } else {
      formData.append(key, listingData[key] as string | Blob)
    }
  })

  const { listing } = await apiFetch(`/api/listings/${listingData.slug}`, {
    method: 'PUT',
    body: formData,
  })
  return listing
}

export default function useUpdateListing() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()

  return useMutation({
    mutationFn: updateListingRequest,
    onSuccess: (updatedListing) => {
      captureEvent('listing-updated', {
        listingSlug: updatedListing?.slug,
        webSlug,
      })
    },
    onSettled: (updatedListing, _error, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          'listings',
          'detail',
          { webSlug, listingSlug: updatedListing?.slug ?? variables.slug },
        ],
      })
      queryClient.invalidateQueries({
        queryKey: ['listings', 'list', { webSlug }],
      })
      queryClient.invalidateQueries({
        queryKey: ['categories', { webSlug }],
      })
      queryClient.invalidateQueries({
        queryKey: ['tags', { webSlug }],
      })
    },
  })
}
