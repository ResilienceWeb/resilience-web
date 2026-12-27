import { renderToStaticMarkup } from 'react-dom/server'
import type { IconType } from 'react-icons'
import {
  FaBicycle,
  FaBook,
  FaBookOpenReader,
  FaCarrot,
  FaPeopleRoof,
  FaRecycle,
  FaSeedling,
  FaShirt,
  FaTree,
} from 'react-icons/fa6'
import L from 'leaflet'
import {
  MAP_LAYERS,
  PLACE_KINDS,
  type MapLayerId,
  type PlaceKind,
} from '@helpers/nearbyPlaces'

const BADGE_SIZE = 24

const KIND_ICONS: Record<PlaceKind, IconType> = {
  'community-centre': FaPeopleRoof,
  library: FaBookOpenReader,
  allotments: FaCarrot,
  'community-garden': FaSeedling,
  'nature-reserve': FaTree,
  'bike-repair': FaBicycle,
  'second-hand-shop': FaShirt,
  bookcase: FaBook,
  'recycling-centre': FaRecycle,
}

const LAYER_ICONS: Record<MapLayerId, IconType> = {
  community: FaPeopleRoof,
  nature: FaSeedling,
  reuse: FaRecycle,
  cycling: FaBicycle,
}

export const COLORS = Object.fromEntries(
  MAP_LAYERS.map((layer) => [layer.id, layer.color]),
) as Record<MapLayerId, string>

/** Filled and small, where a listing's icon is white and larger. */
function Badge({ icon: Icon, color }: { icon: IconType; color: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full border border-white text-white shadow"
      style={{ backgroundColor: color, width: BADGE_SIZE, height: BADGE_SIZE }}
    >
      <Icon size={13} />
    </span>
  )
}

export function LayerBadge({ layer }: { layer: MapLayerId }) {
  return <Badge icon={LAYER_ICONS[layer]} color={COLORS[layer]} />
}

const markerIcons = new Map<PlaceKind, L.DivIcon>()

export function placeMarkerIcon(kind: PlaceKind): L.DivIcon {
  const cached = markerIcons.get(kind)
  if (cached) return cached

  const icon = L.divIcon({
    html: renderToStaticMarkup(
      <Badge icon={KIND_ICONS[kind]} color={COLORS[PLACE_KINDS[kind].layer]} />,
    ),
    className: 'nearby-place',
    iconSize: [BADGE_SIZE, BADGE_SIZE],
    popupAnchor: [0, -BADGE_SIZE / 2],
  })
  markerIcons.set(kind, icon)
  return icon
}
