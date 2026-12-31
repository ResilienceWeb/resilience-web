'use client'

import {
  type RefObject,
  useEffect,
  useMemo,
  useState,
  useRef,
  useCallback,
} from 'react'
import { BsArrowsFullscreen } from 'react-icons/bs'
import { HiChevronDown, HiChevronUp } from 'react-icons/hi'
import {
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  useMap,
  ZoomControl,
} from 'react-leaflet'
import { useRouter } from 'next/navigation'
import L from 'leaflet'
import type { MarkerClusterGroup as ClusterGroup } from 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import 'leaflet/dist/leaflet.css'
import { getWebUrl } from '@helpers/config'
import {
  createCustomIcon,
  createClusterIcon,
  createRelatedWebIcon,
  escapeHtml,
  markerColorOrDefault,
} from '@helpers/map'
import { MAP_LAYERS, PLACE_KINDS, type MapLayerId } from '@helpers/nearbyPlaces'
import Item from '@components/main-list/item'
import { Button } from '@components/ui/button'
import { Spinner } from '@components/ui/spinner'
import useCanFullScreen from '@hooks/application/useCanFullScreen'
import useCyclePaths from '@hooks/webs/useCyclePaths'
import useNearbyPlaces from '@hooks/webs/useNearbyPlaces'
import useWebDescriptions from '@hooks/webs/useWebDescriptions'
import LayersControl from './LayersControl'
import NearbyPlaces from './NearbyPlaces'
import { COLORS } from './placeIcons'

const CYCLE_PATH_STYLE = { color: COLORS.cycling, weight: 3, opacity: 0.75 }

interface RelatedWeb {
  slug: string
  title: string
  location: {
    latitude: number
    longitude: number
  }
}

interface MapProps {
  webSlug: string
  items?: any[]
  relatedWebs?: RelatedWeb[]
  /** Every category in this web, label-sorted. */
  categories?: { label: string }[]
}

// leaflet.markercluster 2 ships types written for Leaflet 2, which don't line
// up with @types/leaflet for 1.9; the runtime class works with both.
const asLeafletLayer = (group: ClusterGroup) => group as unknown as L.Layer

const POPUP_EXCERPT_LENGTH = 100

function descriptionExcerpt(html: string): string {
  // An inert document: nothing in it runs or loads.
  const text =
    new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''
  const trimmed = text.replace(/\s+/g, ' ').trim()
  return trimmed.length > POPUP_EXCERPT_LENGTH
    ? trimmed.slice(0, POPUP_EXCERPT_LENGTH) + '...'
    : trimmed
}

function popupContent(
  item: ListingNodeType,
  description: string | undefined,
  webSlug: string,
): string {
  const excerpt = description ? descriptionExcerpt(description) : ''
  const color = markerColorOrDefault(item.category?.color)

  return `
    <div class="flex flex-col gap-2 p-2">
      <h3 class="text-lg font-bold">${escapeHtml(item.label)}</h3>
      ${excerpt ? `<p class="m-0 text-sm text-gray-600">${escapeHtml(excerpt)}</p>` : ''}
      ${
        item.category
          ? `<div class="size-fit inline-flex items-center rounded-full px-2 py-1 text-xs font-medium" style="background-color: ${color}20; color: ${color}">
          ${escapeHtml(item.category.label)}
        </div>`
          : ''
      }
      <a href="${escapeHtml(`${getWebUrl(webSlug)}/${item.slug}`)}" class="text-sm text-blue-600 hover:underline">View details</a>
    </div>
  `
}

function MarkerClusterGroup({
  items,
  descriptionsRef,
  webSlug,
}: {
  items: any[]
  descriptionsRef: RefObject<Record<string, string> | undefined>
  webSlug: string
}) {
  const map = useMap()

  useEffect(() => {
    let clusterGroup: ClusterGroup | null = null
    let cancelled = false

    const setupClusterGroup = async () => {
      const { MarkerClusterGroup } = await import('leaflet.markercluster')
      if (cancelled) return

      const group = new MarkerClusterGroup({
        chunkedLoading: true,
        spiderfyOnMaxZoom: true,
        showCoverageOnHover: false,
        zoomToBoundsOnClick: true,
        // Only group markers that are practically on top of each other, so
        // listings show as individual icons instead of number badges.
        maxClusterRadius: 1,
        iconCreateFunction: createClusterIcon,
      })
      clusterGroup = group

      items.forEach((item) => {
        // A category without an icon (e.g. on the Transition web) still gets
        // its colour, so lone markers match the cluster icons around them.
        const markerIcon = item.category
          ? createCustomIcon(
              item.category.icon ?? 'default',
              item.category.color,
            )
          : new L.Icon.Default()

        const marker = L.marker(
          [
            parseFloat(item.location.latitude),
            parseFloat(item.location.longitude),
          ],
          { icon: markerIcon },
        )

        // Expose the category so cluster icons can render its members.
        ;(marker as any).itemCategory = item.category

        // Built when opened, so it can use descriptions that arrived after
        // the markers were placed.
        marker.bindPopup(() =>
          popupContent(
            item,
            item.description ?? descriptionsRef.current?.[item.slug],
            webSlug,
          ),
        )
        group.addLayer(marker)
      })

      map.addLayer(asLeafletLayer(group))
    }

    setupClusterGroup()

    return () => {
      cancelled = true
      if (clusterGroup) {
        map.removeLayer(asLeafletLayer(clusterGroup))
      }
    }
  }, [map, items, descriptionsRef, webSlug])

  return null
}

function FitBoundsToMarkers({ markers }: { markers: [number, number][] }) {
  const map = useMap()

  useEffect(() => {
    if (markers.length > 0) {
      const bounds = L.latLngBounds(
        markers.map((coords) => L.latLng(coords[0], coords[1])),
      )
      map.fitBounds(bounds, { padding: [50, 50] })
    }
  }, [map, markers])

  return null
}

function ListingsMap({
  webSlug,
  items = [],
  relatedWebs = [],
  categories,
}: MapProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const canFullScreen = useCanFullScreen()
  const [isUnmappedPanelOpen, setIsUnmappedPanelOpen] = useState(false)
  const mapContainerRef = useRef<HTMLDivElement>(null)

  const { descriptions } = useWebDescriptions(
    webSlug,
    items.some((item) => item.description === undefined),
  )
  const descriptionsRef = useRef(descriptions)
  useEffect(() => {
    descriptionsRef.current = descriptions
  }, [descriptions])

  const { places = [], hasCyclePaths } = useNearbyPlaces(webSlug)
  const [visibleLayers, setVisibleLayers] = useState<MapLayerId[]>([])
  const availableLayers = MAP_LAYERS.map((layer) => layer.id).filter((id) =>
    id === 'cycling'
      ? hasCyclePaths
      : places.some((place) => PLACE_KINDS[place.kind].layer === id),
  )
  const showCyclePaths = visibleLayers.includes('cycling')
  const { cyclePaths } = useCyclePaths(webSlug, showCyclePaths)
  const visiblePlaces = places.filter((place) =>
    visibleLayers.includes(PLACE_KINDS[place.kind].layer),
  )

  const categoriesIndexes = useMemo(() => {
    const obj: Record<string, number> = {}
    categories?.map((c, i) => (obj[c.label] = i))
    return obj
  }, [categories])

  const toggleFullScreen = useCallback(() => {
    if (!document.fullscreenElement) {
      // iPhone Safari has no element fullscreen API at all.
      if (!mapContainerRef.current?.requestFullscreen) return
      mapContainerRef.current
        .requestFullscreen()
        .then(() => setIsFullScreen(true))
        .catch((err) => {
          console.error(
            `Error attempting to enable full-screen mode: ${err.message} (${err.name})`,
          )
        })
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullScreen(false))
        .catch((err) => {
          console.error(
            `Error attempting to exit full-screen mode: ${err.message} (${err.name})`,
          )
        })
    }
  }, [])

  useEffect(() => {
    import('./leaflet-icon-fix')

    // Simulate loading time for map initialization
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 500)

    return () => {
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    const handleFullScreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement)
    }
    document.addEventListener('fullscreenchange', handleFullScreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullScreenChange)
    }
  }, [])

  const defaultCenter = [52.401, 0.263]
  const defaultZoom = 14

  const listingsWithCoordinates = useMemo(
    () =>
      items.filter(
        (item) => item.location?.latitude && item.location?.longitude,
      ),
    [items],
  )

  const listingsWithoutCoordinates = useMemo(
    () =>
      items.filter(
        (item) => !item.location?.latitude || !item.location?.longitude,
      ),
    [items],
  )

  // Create array of marker positions for the FitBoundsToMarkers component
  const markerPositions = listingsWithCoordinates.map(
    (item) =>
      [
        parseFloat(item.location.latitude),
        parseFloat(item.location.longitude),
      ] as [number, number],
  )

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {listingsWithoutCoordinates.length > 0 && (
        <div className="border-b bg-gray-50">
          <button
            className="flex w-full items-center justify-between px-4 py-2.5 text-sm"
            onClick={() => setIsUnmappedPanelOpen((prev) => !prev)}
          >
            <span className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full text-xs font-bold">
                {listingsWithoutCoordinates.length}
              </span>
              listing
              {listingsWithoutCoordinates.length !== 1 ? 's' : ''} without a
              location
              {!isUnmappedPanelOpen && (
                <span className="text-xs">— click to show</span>
              )}
            </span>
            {isUnmappedPanelOpen ? (
              <HiChevronUp className="h-5 w-5" />
            ) : (
              <HiChevronDown className="h-5 w-5" />
            )}
          </button>
          {isUnmappedPanelOpen && (
            <div className="border-t px-4 pb-4">
              <div className="flex gap-4 overflow-x-auto py-3">
                {listingsWithoutCoordinates.map((item) => (
                  <div key={item.id} className="w-[220px] shrink-0">
                    <Item
                      categoriesIndexes={categoriesIndexes}
                      dataItem={item}
                      simplified
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {isLoading ? (
        <div className="flex h-[calc(100vh-150px)] w-full flex-col items-center justify-center bg-white">
          <Spinner />
        </div>
      ) : listingsWithCoordinates.length === 0 ? (
        <div className="flex h-[calc(100vh-150px)] w-full flex-col items-center justify-center bg-white">
          <div className="max-w-md text-center">
            <h3 className="mb-2 text-xl font-semibold">
              No locations to display
            </h3>
            <p className="text-gray-600">
              Try adjusting your filters or switching to the List view.
            </p>
          </div>
        </div>
      ) : (
        <>
          {/* isolate: keeps the controls' z-1000 from covering page dropdowns */}
          <div
            ref={mapContainerRef}
            className="relative isolate min-h-0 flex-1"
          >
            {availableLayers.length > 0 && (
              <LayersControl
                available={availableLayers}
                visible={visibleLayers}
                onChange={setVisibleLayers}
              />
            )}
            {canFullScreen && (
              <Button
                variant="outline"
                onClick={toggleFullScreen}
                className="absolute top-3 right-3 z-1000 bg-white flex items-center gap-1 text-xs py-1 h-auto shadow-md"
              >
                <BsArrowsFullscreen className="h-3 w-3" />
                {isFullScreen ? 'Exit fullscreen' : 'Fullscreen'}
              </Button>
            )}
            <MapContainer
              center={defaultCenter as [number, number]}
              zoom={defaultZoom}
              scrollWheelZoom={true}
              zoomControl={false}
              style={{ height: '100%', width: '100%' }}
            >
              <ZoomControl position="bottomleft" />
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {markerPositions.length > 0 && (
                <FitBoundsToMarkers markers={markerPositions} />
              )}

              <MarkerClusterGroup
                items={listingsWithCoordinates}
                descriptionsRef={descriptionsRef}
                webSlug={webSlug}
              />

              {showCyclePaths && cyclePaths && (
                // One line for them all: a city has thousands.
                <Polyline
                  className="cycle-paths"
                  positions={cyclePaths}
                  interactive={false}
                  pathOptions={CYCLE_PATH_STYLE}
                />
              )}

              <NearbyPlaces places={visiblePlaces} />

              {relatedWebs.map((web) => (
                <Marker
                  key={web.slug}
                  position={[
                    Number(web.location.latitude),
                    Number(web.location.longitude),
                  ]}
                  icon={createRelatedWebIcon(web.title)}
                  eventHandlers={{
                    click: () => {
                      router.push(`${getWebUrl(web.slug)}?view=map`)
                    },
                  }}
                />
              ))}
            </MapContainer>
          </div>
        </>
      )}
    </div>
  )
}

export default ListingsMap
