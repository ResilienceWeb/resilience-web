import * as Sentry from '@sentry/nextjs'
import {
  getWebsDueForNearbyPlaces,
  saveNearbyPlaces,
  postponeNearbyPlaces,
} from '@db/nearbyPlacesRepository'
import { fetchNearby, type Bounds } from './overpass'

const DAY_MS = 24 * 60 * 60 * 1000
const REFRESH_DAYS = 30
const RETRY_DAYS = 1
// Overpass is a shared, free service.
const WEBS_PER_RUN = 5
// Netlify stops a request at 60 seconds, and the last web started can take 25.
const START_WITHIN_MS = 25_000

const MAX_RADIUS_KM = 15
const PADDING_KM = 1
const KM_PER_DEGREE = 111

type Point = { latitude: number; longitude: number }

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? 0
}

const kmPerDegreeLongitude = (latitude: number) =>
  KM_PER_DEGREE * Math.cos((latitude * Math.PI) / 180)

/**
 * The area most of a web's listings are in, ignoring the odd one far away.
 * `null` when they are too spread out to have one, as for a national web.
 */
export function boundsOfListings(points: Point[]): Bounds | null {
  if (points.length === 0) return null

  const latitude = median(points.map((point) => point.latitude))
  const longitude = median(points.map((point) => point.longitude))
  const kmPerLongitude = kmPerDegreeLongitude(latitude)

  const local = points.filter(
    (point) =>
      Math.hypot(
        (point.latitude - latitude) * KM_PER_DEGREE,
        (point.longitude - longitude) * kmPerLongitude,
      ) <= MAX_RADIUS_KM,
  )
  if (local.length <= points.length / 2) return null

  const latitudes = local.map((point) => point.latitude)
  const longitudes = local.map((point) => point.longitude)
  const latitudePadding = PADDING_KM / KM_PER_DEGREE
  const longitudePadding = PADDING_KM / kmPerLongitude
  return {
    south: Math.min(...latitudes) - latitudePadding,
    west: Math.min(...longitudes) - longitudePadding,
    north: Math.max(...latitudes) + latitudePadding,
    east: Math.max(...longitudes) + longitudePadding,
  }
}

/** Refetches the places and cycle paths for the webs that have waited longest. */
export async function refreshNearbyPlaces(now: Date) {
  const webs = await getWebsDueForNearbyPlaces(now, WEBS_PER_RUN)
  const inDays = (days: number) => new Date(now.getTime() + days * DAY_MS)
  const summary = { refreshed: [] as string[], failed: [] as string[] }

  const startBefore = Date.now() + START_WITHIN_MS

  // One at a time: Overpass allows each address only a couple at once.
  for (const web of webs) {
    if (Date.now() > startBefore) break
    try {
      const bounds = boundsOfListings(web.points)
      const nearby = bounds
        ? await fetchNearby(bounds)
        : { places: [], cyclePaths: [] }
      await saveNearbyPlaces(web.id, nearby, inDays(REFRESH_DAYS))
      summary.refreshed.push(web.slug)
    } catch (error) {
      console.error(`[RW] Nearby places failed for ${web.slug}:`, error)
      Sentry.captureException(error)
      await postponeNearbyPlaces(web.id, inDays(RETRY_DAYS))
      summary.failed.push(web.slug)
    }
  }
  return summary
}
