import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import useWeb from '@hooks/webs/useWeb'
import { useAppContext } from '@store/hooks'

const featureListingRequest = async ({
  id,
  webId,
}: {
  id: number
  webId: number | undefined
}) => {
  const { listing } = await apiFetch(`api/listing/${id}/feature`, {
    method: 'PATCH',
    json: { webId },
  })
  return listing
}

export const unfeatureListingRequest = async ({
  id,
  webId,
}: {
  id: number
  webId: number | undefined
}) => {
  const { listing } = await apiFetch(`api/listing/${id}/unfeature`, {
    method: 'PATCH',
    json: { webId },
  })
  return listing
}

export default function useFeatureListing() {
  const queryClient = useQueryClient()
  const { selectedWebSlug: webSlug } = useAppContext()
  const { web } = useWeb({ webSlug })

  const { mutate: featureListing } = useMutation({
    mutationFn: (id: number) => featureListingRequest({ id, webId: web?.id }),
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['listings', 'list', { webSlug }],
      })
    },
  })

  const { mutate: unfeatureListing } = useMutation({
    mutationFn: (id: number) => unfeatureListingRequest({ id, webId: web?.id }),
    onSettled: () => {
      queryClient.invalidateQueries({
        queryKey: ['listings', 'list', { webSlug }],
      })
    },
  })

  return {
    featureListing,
    unfeatureListing,
  }
}
