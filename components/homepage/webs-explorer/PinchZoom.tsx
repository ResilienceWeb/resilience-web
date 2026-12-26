'use client'

import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import type L from 'leaflet'

// Safari only, so not in the DOM types
type GestureEvent = MouseEvent & { scale: number }
declare global {
  interface HTMLElementEventMap {
    gesturestart: GestureEvent
    gesturechange: GestureEvent
  }
}

const PINCH_IDLE_MS = 300

/**
 * A trackpad pinch reaches the page as ctrl+wheel (or as gesture events in
 * Safari), and zooms the whole page unless the map claims it.
 */
export default function PinchZoom() {
  const map = useMap()

  useEffect(() => {
    const container = map.getContainer()
    let pendingLevels = 0
    let lastPinchAt = 0
    let lastScale = 1
    let zooming = false
    let point: L.Point | null = null

    // Leaflet drops zoom requests made mid-animation, so the pinch adds up
    // here and is applied a whole level at a time
    const flush = () => {
      const levels = Math.round(pendingLevels)
      if (zooming || !point || levels === 0) return

      pendingLevels -= levels
      const zoom = Math.min(
        map.getMaxZoom(),
        Math.max(map.getMinZoom(), map.getZoom() + levels),
      )
      if (zoom !== map.getZoom()) map.setZoomAround(point, zoom)
    }

    const pinch = (event: MouseEvent, levels: number) => {
      if (event.timeStamp - lastPinchAt > PINCH_IDLE_MS) pendingLevels = 0
      lastPinchAt = event.timeStamp
      pendingLevels += levels
      point = map.mouseEventToContainerPoint(event)
      flush()
    }

    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      event.stopPropagation()
      // Browsers report a pinch as 100 * ln(scale)
      pinch(event, -event.deltaY / (100 * Math.LN2))
    }
    const onGestureStart = (event: GestureEvent) => {
      event.preventDefault()
      lastScale = 1
    }
    const onGestureChange = (event: GestureEvent) => {
      event.preventDefault()
      pinch(event, Math.log2(event.scale / lastScale))
      lastScale = event.scale
    }
    const onZoomStart = () => {
      zooming = true
    }
    const onZoomEnd = () => {
      zooming = false
      flush()
    }

    // On touch screens Leaflet handles the pinch itself
    const hasTrackpadGestures =
      'GestureEvent' in window && navigator.maxTouchPoints === 0

    map.on('zoomstart', onZoomStart)
    map.on('zoomend', onZoomEnd)
    // Capture, so Leaflet's own wheel handler doesn't zoom a second time
    container.addEventListener('wheel', onWheel, {
      capture: true,
      passive: false,
    })
    if (hasTrackpadGestures) {
      container.addEventListener('gesturestart', onGestureStart)
      container.addEventListener('gesturechange', onGestureChange)
    }

    return () => {
      map.off('zoomstart', onZoomStart)
      map.off('zoomend', onZoomEnd)
      container.removeEventListener('wheel', onWheel, { capture: true })
      container.removeEventListener('gesturestart', onGestureStart)
      container.removeEventListener('gesturechange', onGestureChange)
    }
  }, [map])

  return null
}
