import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

// iPhone Safari has no element fullscreen API, so a fullscreen button there
// can only be a button that does nothing.
const useCanFullScreen = () =>
  useSyncExternalStore(
    subscribe,
    () => document.fullscreenEnabled === true,
    () => false,
  )

export default useCanFullScreen
