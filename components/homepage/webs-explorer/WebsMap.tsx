'use client'

import { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet'
import { getImageProps } from 'next/image'
import L from 'leaflet'
import type {
  MarkerCluster,
  MarkerClusterGroup as ClusterGroup,
} from 'leaflet.markercluster'
import 'leaflet.markercluster/dist/MarkerCluster.Default.css'
import 'leaflet/dist/leaflet.css'
import { getWebUrl } from '@helpers/config'
import { escapeHtml } from '@helpers/map'
import { captureEvent } from '@helpers/posthog'
import { type MappedWeb, isNewWeb, shortPlaceName } from '../webs'
import PinchZoom from './PinchZoom'

const UK_CENTER: [number, number] = [54.5, -2.5]
const UK_ZOOM = 6
const FIT_PADDING: [number, number] = [48, 48]
const MARKER_IMAGE_WIDTH = 96
// Any further out, the names would cover each other and the map
const LABEL_MIN_ZOOM = 7

interface WebsMapProps {
  webs: MappedWeb[]
  activeSlug: string | null
  selectedSlug: string | null
  onSelect: (slug: string) => void
  onDeselect: (slug: string) => void
}

type WebMarker = L.Marker & { web: MappedWeb }

// leaflet.markercluster 2 ships types written for Leaflet 2, which don't line
// up with @types/leaflet for 1.9; the runtime classes work with both.
const asLeafletGroup = (group: ClusterGroup) =>
  group as unknown as L.FeatureGroup

// Web images are wide (around 2:1), so a round marker cropped from one needs
// a file about twice the marker's width; `getImageProps` hands back the 2x
// candidate as `src`
function imageUrl(src: string, size: number) {
  return getImageProps({ src, alt: '', width: size, height: size, quality: 80 })
    .props.src
}

function listingCountLabel(web: MappedWeb) {
  const count = web._count?.listings ?? 0
  return `${count.toLocaleString('en-GB')} listing${count === 1 ? '' : 's'}`
}

function webIcon(web: MappedWeb) {
  return L.divIcon({
    html: `<div class="web-marker"><img src="${escapeHtml(imageUrl(web.image, MARKER_IMAGE_WIDTH))}" alt="" /></div><span class="web-marker__label">${escapeHtml(web.title)}</span>`,
    className: 'web-marker-icon',
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -24],
    tooltipAnchor: [0, -24],
  })
}

// Changes the icon already on the map: replacing it would reload the photo and
// skip the transition
function setHighlighted(marker: WebMarker | undefined, highlighted: boolean) {
  marker
    ?.getElement()
    ?.querySelector('.web-marker')
    ?.classList.toggle('web-marker--active', highlighted)
  marker?.setZIndexOffset(highlighted ? 1000 : 0)
}

// A small fan of the clustered webs' photos with a count, so webs that sit
// close together (Cambridge has three) read as a group rather than one web
function clusterIcon(cluster: MarkerCluster) {
  const markers = cluster.getAllChildMarkers() as unknown as WebMarker[]
  const photos = markers
    .slice(0, 3)
    .map(
      (marker, index) =>
        `<img src="${escapeHtml(imageUrl(marker.web.image, MARKER_IMAGE_WIDTH))}" alt="" style="left: ${index * 16}px; z-index: ${3 - index}" />`,
    )
    .join('')
  const width = 44 + 16 * (Math.min(markers.length, 3) - 1)

  return L.divIcon({
    html: `<div class="web-cluster" style="width: ${width}px">${photos}<span>${markers.length}</span></div>`,
    className: 'web-marker-icon',
    iconSize: [width, 44],
    iconAnchor: [width / 2, 22],
  })
}

function popupContent(web: MappedWeb) {
  const placeName = shortPlaceName(web.location?.description)
  const place = placeName
    ? `<p class="web-popup__place">${escapeHtml(placeName)}</p>`
    : ''
  const badge = isNewWeb(web.publishedAt)
    ? '<span class="web-popup__badge">New</span>'
    : ''

  return `
    <div class="web-popup__image">
      <img src="${escapeHtml(imageUrl(web.image, 320))}" alt="" />
      ${badge}
    </div>
    <div class="web-popup__body">
      <p class="web-popup__title">${escapeHtml(web.title)}</p>
      ${place}
      <p class="web-popup__count">${listingCountLabel(web)}</p>
      <a class="web-popup__link" href="${escapeHtml(getWebUrl(web.slug))}" data-slug="${escapeHtml(web.slug)}">Explore this web &rarr;</a>
    </div>
  `
}

function WebMarkers({
  webs,
  activeSlug,
  selectedSlug,
  onSelect,
  onDeselect,
}: WebsMapProps) {
  const map = useMap()
  const markersRef = useRef(new Map<string, WebMarker>())
  const highlightedRef = useRef(new Set<string | null>())

  // Markers are built once per set of webs, so the handlers read the latest
  // callbacks through a ref rather than rebuilding every marker on render
  const handlersRef = useRef({ onSelect, onDeselect })
  useEffect(() => {
    handlersRef.current = { onSelect, onDeselect }
  }, [onSelect, onDeselect])

  useEffect(() => {
    let group: L.FeatureGroup | null = null
    let cancelled = false
    const markers = markersRef.current

    const setup = async () => {
      const { MarkerClusterGroup } = await import('leaflet.markercluster')
      if (cancelled) return

      const clusters = asLeafletGroup(
        new MarkerClusterGroup({
          showCoverageOnHover: false,
          spiderfyOnMaxZoom: true,
          maxClusterRadius: 28,
          iconCreateFunction: clusterIcon,
        }),
      )
      group = clusters

      webs.forEach((web) => {
        const marker = L.marker(
          [web.location.latitude, web.location.longitude],
          {
            icon: webIcon(web),
            title: web.title,
            alt: web.title,
            riseOnHover: true,
          },
        ) as WebMarker
        marker.web = web

        marker
          .bindTooltip(escapeHtml(web.title), {
            direction: 'top',
            className: 'web-marker-tooltip',
          })
          .bindPopup(popupContent(web), {
            className: 'web-popup',
            minWidth: 260,
            maxWidth: 260,
          })
          // Leaving a cluster or coming back into view gives it a new icon
          .on('add', () =>
            setHighlighted(marker, highlightedRef.current.has(web.slug)),
          )
          .on('popupopen', () => {
            marker.closeTooltip()
            handlersRef.current.onSelect(web.slug)
          })
          .on('popupclose', () => handlersRef.current.onDeselect(web.slug))

        markers.set(web.slug, marker)
        clusters.addLayer(marker)
      })

      map.addLayer(clusters)
      if (webs.length > 0) {
        map.fitBounds(clusters.getBounds(), {
          padding: FIT_PADDING,
          maxZoom: 9,
        })
      }
    }

    setup()

    return () => {
      cancelled = true
      markers.clear()
      if (group) map.removeLayer(group)
    }
  }, [map, webs])

  useEffect(() => {
    const previous = highlightedRef.current
    const next = new Set([activeSlug, selectedSlug])
    highlightedRef.current = next

    previous.forEach((slug) => {
      if (slug && !next.has(slug))
        setHighlighted(markersRef.current.get(slug), false)
    })
    next.forEach((slug) => {
      if (slug && !previous.has(slug))
        setHighlighted(markersRef.current.get(slug), true)
    })
  }, [activeSlug, selectedSlug])

  useEffect(() => {
    const container = map.getContainer()
    const trackExplore = (event: MouseEvent) => {
      const link = (event.target as HTMLElement).closest<HTMLElement>(
        '.web-popup__link',
      )
      if (link) {
        captureEvent('web-popup-explore-click', { slug: link.dataset.slug })
      }
    }
    container.addEventListener('click', trackExplore)
    return () => container.removeEventListener('click', trackExplore)
  }, [map])

  return null
}

function LabelsWhenZoomedIn() {
  const map = useMap()

  useEffect(() => {
    const update = () =>
      map
        .getContainer()
        .classList.toggle('webs-map--labels', map.getZoom() >= LABEL_MIN_ZOOM)
    update()
    map.on('zoomend', update)
    return () => {
      map.off('zoomend', update)
    }
  }, [map])

  return null
}

// Scrolling the page past the map shouldn't zoom it, so the wheel only
// zooms once someone has clicked into the map
function ScrollWheelZoomOnFocus() {
  const map = useMap()

  useEffect(() => {
    const enable = () => map.scrollWheelZoom.enable()
    const disable = () => map.scrollWheelZoom.disable()
    map.on('click focus', enable)
    map.on('blur mouseout', disable)
    return () => {
      map.off('click focus', enable)
      map.off('blur mouseout', disable)
    }
  }, [map])

  return null
}

export default function WebsMap(props: WebsMapProps) {
  return (
    <MapContainer
      center={UK_CENTER}
      zoom={UK_ZOOM}
      scrollWheelZoom={false}
      zoomControl={false}
      className="webs-map h-full w-full"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      <ZoomControl position="bottomright" />
      <ScrollWheelZoomOnFocus />
      <PinchZoom />
      <LabelsWhenZoomedIn />
      <WebMarkers {...props} />
    </MapContainer>
  )
}
