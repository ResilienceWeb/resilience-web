export const MAP_LAYERS = [
  { id: 'community', label: 'Community spaces', color: '#7c5cad' },
  { id: 'nature', label: 'Growing and nature', color: '#4b8b4f' },
  { id: 'reuse', label: 'Repair and reuse', color: '#b8692e' },
  { id: 'cycling', label: 'Cycle paths', color: '#1d6fd1' },
] as const

export type MapLayerId = (typeof MAP_LAYERS)[number]['id']

export const PLACE_KINDS = {
  'community-centre': { label: 'Community centre', layer: 'community' },
  library: { label: 'Library', layer: 'community' },
  allotments: { label: 'Allotments', layer: 'nature' },
  'community-garden': { label: 'Community garden', layer: 'nature' },
  'nature-reserve': { label: 'Nature reserve', layer: 'nature' },
  'bike-repair': { label: 'Bike repair stand', layer: 'reuse' },
  'second-hand-shop': {
    label: 'Charity or second-hand shop',
    layer: 'reuse',
  },
  bookcase: { label: 'Public bookcase', layer: 'reuse' },
  'recycling-centre': { label: 'Recycling centre', layer: 'reuse' },
} as const satisfies Record<string, { label: string; layer: MapLayerId }>

export type PlaceKind = keyof typeof PLACE_KINDS

export const WHEELCHAIR_LABELS = {
  yes: 'Wheelchair accessible',
  limited: 'Limited wheelchair access',
  no: 'Not wheelchair accessible',
} as const

export type Wheelchair = keyof typeof WHEELCHAIR_LABELS

export type NearbyPlace = {
  /** The OpenStreetMap element, e.g. `way/123`: its path on openstreetmap.org. */
  id: string
  kind: PlaceKind
  lat: number
  lon: number
  name?: string
  operator?: string
  address?: string
  website?: string
  /** In OpenStreetMap's own format: see `formatOpeningHours`. */
  hours?: string
  wheelchair?: Wheelchair
}

/** The points a path runs through. */
export type CyclePath = [lat: number, lon: number][]
