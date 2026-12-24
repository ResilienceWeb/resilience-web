import { useMutation } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'

async function createListingEditRequest(listingData) {
  const formData = new FormData()
  Object.keys(listingData).forEach((key) => {
    if (key === 'socials' || key === 'actions' || key === 'tags') {
      formData.append(key, JSON.stringify(listingData[key]))
    } else if (key === 'image') {
      if (listingData[key] === null) {
        formData.append(key, 'null')
      } else {
        formData.append(key, listingData[key])
      }
    } else {
      formData.append(key, listingData[key])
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
