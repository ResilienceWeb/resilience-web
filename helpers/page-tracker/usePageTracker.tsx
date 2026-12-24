'use client'

import { useSyncExternalStore, useRef } from 'react'
import type { PageTrackerState } from './types'

const INITIAL_STATE: PageTrackerState = {
  pageIndex: 0,
  referrer: '',
  pageEvent: undefined,
  isFirstPage: true,
  isLastPage: true,
  pageHistory: [],
  pageHistoryLength: 0,
}

export const pageTrackerStore = {
  state: {
    ...INITIAL_STATE,
  },
  listeners: new Set<() => void>(),

  getState(): PageTrackerState {
    return this.state
  },

  getImmutablePageHistory(): PageTrackerState['pageHistory'] {
    return this.state.pageHistory.slice()
  },

  setState: (newState: Partial<PageTrackerState>) => {
    pageTrackerStore.state = {
      ...pageTrackerStore.state,
      ...newState,
    }
    requestAnimationFrame(() => {
      pageTrackerStore.listeners.forEach((listener) => listener())
    })
  },

  subscribe: (listener: () => void) => {
    pageTrackerStore.listeners.add(listener)
    return () => pageTrackerStore.listeners.delete(listener) // 返回取消訂閱的函數
  },
}

/**
 * get PageTrackerStore in any function.
 **/
export const getPageTrackerStore = () => {
  return pageTrackerStore.getState()
}

export const usePageTracker = <T,>(
  selector: (state: PageTrackerState) => T,
): T => {
  const lastSelectedRef = useRef<{ value: T } | null>(null)

  return useSyncExternalStore(
    pageTrackerStore.subscribe,
    () => {
      const selected = selector(pageTrackerStore.getState())

      if (
        !lastSelectedRef.current ||
        JSON.stringify(lastSelectedRef.current.value) !==
          JSON.stringify(selected)
      ) {
        lastSelectedRef.current = { value: selected }
      }
      return lastSelectedRef.current.value
    },
    () => selector(pageTrackerStore.getState()),
  )
}
