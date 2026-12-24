import type { ReactNode } from 'react'
import { useLocalStorage } from 'usehooks-ts'
import useAllowedWebs from '@hooks/webs/useAllowedWebs'
import { AppContext } from './AppContext'

const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [selectedWebSlug, setSelectedWebSlug] = useLocalStorage<
    string | undefined
  >('selected-web-slug', undefined)

  const { allowedWebs, myWebs } = useAllowedWebs()

  // The user's own webs are known on the first render; the rest only once the
  // session says they're an admin.
  const selectedWebId = (
    myWebs?.find((web) => web.slug === selectedWebSlug) ??
    allowedWebs?.find((web) => web.slug === selectedWebSlug)
  )?.id

  const value = {
    selectedWebSlug,
    setSelectedWebSlug,
    selectedWebId,
  }

  return <AppContext value={value}>{children}</AppContext>
}

export default StoreProvider
