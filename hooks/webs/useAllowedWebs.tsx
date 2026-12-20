import { useSession } from '@auth-client'
import useMyWebAccess from '@hooks/web-access/useMyWebAccess'
import useWebs from '@hooks/webs/useWebs'

const useAllowedWebs = () => {
  const { data: session, isPending: isLoadingSession } = useSession()
  const isAdmin = session?.user.role === 'admin'

  // Every web with its listings is a large, slow response. Only admins, who
  // may open any web, need it; waiting on it held up everyone's dashboard.
  const {
    webs,
    isPending: isPendingWebs,
    isFetching: isFetchingWebs,
  } = useWebs({ enabled: isAdmin })
  const {
    accessibleWebs,
    isPending: isLoadingWebAccess,
    isFetching: isFetchingWebAccess,
  } = useMyWebAccess()

  // Webs the user has explicit WebAccess to. Drives the web selector dropdown
  // for everyone, including admins. The admin layout prefetches this on the
  // server, so it's there on the first render.
  const myWebs = isLoadingWebAccess ? null : accessibleWebs

  // Webs the user is permitted to select/view. Admins can access any web; this
  // is used for permission/validation rather than what's shown in the dropdown.
  const allAllowedWebs = (() => {
    if (isLoadingSession) {
      return null
    }

    if (isAdmin) {
      return webs ?? null
    }

    return myWebs
  })()

  const isLoadingWebs = isAdmin && (isPendingWebs || isFetchingWebs)

  return {
    allowedWebs: allAllowedWebs,
    myWebs,
    isAdmin,
    isLoadingWebs,
    isLoading:
      isLoadingSession ||
      isLoadingWebAccess ||
      isFetchingWebAccess ||
      isLoadingWebs,
  }
}

export default useAllowedWebs
