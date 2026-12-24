import { createContext } from 'react'

export const AppContext = createContext<{
  selectedWebSlug: string | undefined
  selectedWebId: number | undefined
  setSelectedWebSlug: (webSlug: string) => void
}>({
  selectedWebSlug: undefined,
  selectedWebId: undefined,
  setSelectedWebSlug: () => {},
})
