import type { Category } from '@prisma-client'
import { useQuery } from '@tanstack/react-query'
import { apiFetch } from '@helpers/api'
import { useAppContext } from '@store/hooks'

async function fetchCategoriesRequest({ queryKey }) {
  const [_key, { webSlug }] = queryKey
  const { data } = await apiFetch(`/api/categories?web=${webSlug}`)
  return data
}

/** The categories of the web being edited, or of `webSlug` when given. */
export default function useCategories({
  webSlug: webSlugOverride,
}: { webSlug?: string } = {}) {
  const { selectedWebSlug } = useAppContext()
  const webSlug = webSlugOverride ?? selectedWebSlug
  const {
    data: categories,
    isPending,
    isError,
  } = useQuery<Category[]>({
    queryKey: ['categories', { webSlug }],
    queryFn: fetchCategoriesRequest,
    refetchOnWindowFocus: false,
    enabled: Boolean(webSlug),
  })

  return {
    categories: categories?.toSorted((category1, category2) => {
      if (category1.label < category2.label) {
        return -1
      }
      if (category1.label > category2.label) {
        return 1
      }
      return 0
    }),
    isPending,
    isError,
  }
}
