import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** False on the server and during hydration; true in every render after. */
const useIsHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )

export default useIsHydrated
