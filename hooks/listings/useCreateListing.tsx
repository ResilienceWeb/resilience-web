import type { ListingFormData } from '@/lib/listing-form/schema'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { captureEvent } from '@helpers/posthog'
import { useAppContext } from '@store/hooks'

async function createListingRequest(listingData: ListingFormData) {
  const formData = new FormData()
  Object.keys(listingData).forEach((key) => {
    if (key === 'socials' || key === 'actions') {
      formData.append(key, JSON.stringify(listingData[key]))
    } else {
      formData.append(key, listingData[key] as string | Blob)
    }
  })

  const { listing } = await apiFetch('/api/listings', {
    method: 'POST',
    body: formData,
  })
  return listing
}

export default function useCreateListing() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()

  return useMutation({
    mutationFn: createListingRequest,
    onSuccess: (listing) => {
      captureEvent('listing-created', {
        listingSlug: listing?.slug,
        webSlug,
      })
    },
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['listings'],
      })
    },
  })
}
