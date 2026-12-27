import {
  WHEELCHAIR_LABELS,
  type NearbyPlace,
  type PlaceKind,
  type Wheelchair,
} from '@helpers/nearbyPlaces'
import { simplifyLine, type LatLon } from './simplify-line'

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter'
const QUERY_TIMEOUT_S = 20
// Too small to notice on the map, yet it more than halves the points.
const PATH_TOLERANCE_M = 5

export type Bounds = {
  south: number
  west: number
  north: number
  east: number
}

type Tags = Record<string, string>

type OverpassElement = {
  type: 'node' | 'way' | 'relation'
  id: number
  lat?: number
  lon?: number
  center?: { lat: number; lon: number }
  tags?: Tags
  geometry?: { lat: number; lon: number }[]
}

// Paths of their own, not lanes painted on a road.
const CYCLE_PATH_SELECTORS = [
  '[highway=cycleway]',
  '[highway~"^(path|footway|track|bridleway)$"][bicycle=designated]',
].map((selector) => `${selector}[access!~"^(private|no)$"]`)

const PLACE_SELECTORS = [
  '[amenity~"^(community_centre|library|bicycle_repair_station|public_bookcase)$"]',
  '[amenity=recycling][recycling_type=centre]',
  '[landuse=allotments]',
  '[leisure=garden]["garden:type"=community]',
  '[leisure=nature_reserve]',
  '[shop~"^(charity|second_hand)$"]',
]

function kindOf(tags: Tags): PlaceKind | undefined {
  if (tags.amenity === 'community_centre') return 'community-centre'
  if (tags.amenity === 'library') return 'library'
  if (tags.amenity === 'bicycle_repair_station') return 'bike-repair'
  if (tags.amenity === 'public_bookcase') return 'bookcase'
  if (tags.amenity === 'recycling') return 'recycling-centre'
  if (tags.landuse === 'allotments') return 'allotments'
  if (tags.leisure === 'garden') return 'community-garden'
  if (tags.leisure === 'nature_reserve') return 'nature-reserve'
  if (tags.shop) return 'second-hand-shop'
  return undefined
}

function websiteOf(tags: Tags): string | undefined {
  const value = tags.website ?? tags['contact:website'] ?? tags.url
  // Several values are separated by semicolons.
  const first = value?.split(';')[0]?.trim()
  if (!first) return undefined
  const url = URL.parse(/^www\./i.test(first) ? `https://${first}` : first)
  // Anyone can edit OpenStreetMap, so this could be a `javascript:` link.
  return url?.protocol === 'https:' || url?.protocol === 'http:'
    ? url.href
    : undefined
}

function addressOf(tags: Tags): string | undefined {
  const street = tags['addr:street']
  if (!street) return undefined
  const number = tags['addr:housenumber']
  return [number ? `${number} ${street}` : street, tags['addr:postcode']]
    .filter(Boolean)
    .join(', ')
}

const isWheelchair = (value: string | undefined): value is Wheelchair =>
  value !== undefined && Object.hasOwn(WHEELCHAIR_LABELS, value)

function detailsOf(tags: Tags): Partial<NearbyPlace> {
  const details: Partial<NearbyPlace> = {
    name: tags.name,
    operator: tags.operator === tags.name ? undefined : tags.operator,
    address: addressOf(tags),
    website: websiteOf(tags),
    hours: tags.opening_hours,
    wheelchair: isWheelchair(tags.wheelchair) ? tags.wheelchair : undefined,
  }
  return Object.fromEntries(
    Object.entries(details).filter(([, value]) => value !== undefined),
  )
}

export function parsePlaces(elements: OverpassElement[]): NearbyPlace[] {
  return elements.flatMap((element) => {
    const tags = element.tags ?? {}
    const kind = kindOf(tags)
    // Areas have no position of their own, only the centre we ask for.
    const lat = element.lat ?? element.center?.lat
    const lon = element.lon ?? element.center?.lon
    if (!kind || lat === undefined || lon === undefined) return []
    // Allotments are routinely tagged private because plots are rented, yet
    // are still worth knowing about. A private library or garden isn't.
    const isPrivate = tags.access === 'private' || tags.access === 'no'
    if (isPrivate && kind !== 'allotments') return []

    return [
      {
        id: `${element.type}/${element.id}`,
        kind,
        lat: Number(lat.toFixed(5)),
        lon: Number(lon.toFixed(5)),
        ...detailsOf(tags),
      },
    ]
  })
}

export function parseCyclePaths(elements: OverpassElement[]): LatLon[][] {
  return elements.flatMap(({ geometry }) =>
    geometry
      ? [
          simplifyLine(
            geometry.map(({ lat, lon }): LatLon => [
              Number(lat.toFixed(5)),
              Number(lon.toFixed(5)),
            ]),
            PATH_TOLERANCE_M,
          ),
        ]
      : [],
  )
}

const union = (type: 'nwr' | 'way', selectors: string[]) =>
  `(${selectors.map((selector) => `${type}${selector};`).join('')});`

export async function fetchNearby(bounds: Bounds) {
  const bbox = [bounds.south, bounds.west, bounds.north, bounds.east]
    .map((degrees) => degrees.toFixed(4))
    .join(',')
  // Only the paths are asked for with their geometry, which is how the two
  // are told apart in the answer.
  const query = [
    `[out:json][timeout:${QUERY_TIMEOUT_S}][bbox:${bbox}];`,
    `${union('nwr', PLACE_SELECTORS)}out center tags;`,
    `${union('way', CYCLE_PATH_SELECTORS)}out ids geom;`,
  ].join('')

  const response = await fetch(OVERPASS_URL, {
    method: 'POST',
    // Overpass turns away requests with a library's default User-Agent.
    headers: { 'User-Agent': 'community-map-places/1.0' },
    body: new URLSearchParams({ data: query }),
    signal: AbortSignal.timeout((QUERY_TIMEOUT_S + 5) * 1000),
  })
  if (!response.ok) {
    throw new Error(`Overpass responded ${response.status}`)
  }

  const body = (await response.json()) as {
    elements: OverpassElement[]
    remark?: string
  }
  // A query that runs out of time or memory still answers 200, with whatever
  // it had found so far and the error in `remark`.
  if (body.remark?.includes('error')) {
    throw new Error(`Overpass: ${body.remark}`)
  }
  return {
    places: parsePlaces(body.elements),
    cyclePaths: parseCyclePaths(body.elements),
  }
}
