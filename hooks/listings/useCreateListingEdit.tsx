import type { ListingFormData } from '@/lib/listing-form/schema'
import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function createListingEditRequest(listingData: ListingFormData) {
  const formData = new FormData()
  Object.keys(listingData).forEach((key) => {
    if (key === 'socials' || key === 'actions' || key === 'tags') {
      formData.append(key, JSON.stringify(listingData[key]))
    } else if (key === 'image') {
      if (listingData[key] === null) {
        formData.append(key, 'null')
      } else {
        formData.append(key, listingData[key] as string | Blob)
      }
    } else {
      formData.append(key, listingData[key] as string | Blob)
    }
  })

  const { listing } = await apiFetch(
    `/api/listings/${listingData.slug}/edit?web=${listingData.webSlug}`,
    {
      method: 'POST',
      body: formData,
    },
  )
  return listing
}

export default function useUpdateListing() {
  return useMutation({
    mutationFn: createListingEditRequest,
  })
}
