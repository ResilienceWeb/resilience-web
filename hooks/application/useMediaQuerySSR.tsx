import { useCallback, useSyncExternalStore } from 'react'

/**
 * Whether a media query such as '(max-width: 600px)' matches.
 *
 * False on the server and while hydrating, so server-rendered HTML hydrates
 * without a mismatch; the real answer follows straight after.
 */
const useMediaQuerySSR = (query: string) => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', onChange)
      return () => media.removeEventListener('change', onChange)
    },
    [query],
  )

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export default useMediaQuerySSR
