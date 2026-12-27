import { describe, expect, it, vi } from 'vitest'
import { boundsOfListings } from '../nearby-places'
import { parsePlaces } from '../overpass'

vi.mock('@db/nearbyPlacesRepository', () => ({}))

const CAMBRIDGE = { latitude: 52.2, longitude: 0.12 }
const NEARBY = { latitude: 52.22, longitude: 0.15 }
const LONDON = { latitude: 51.5, longitude: -0.12 }
const LEEDS = { latitude: 53.8, longitude: -1.55 }

describe('boundsOfListings', () => {
  it('covers the listings, with a little room around them', () => {
    const bounds = boundsOfListings([CAMBRIDGE, NEARBY])!
    expect(bounds.south).toBeCloseTo(52.191, 3)
    expect(bounds.north).toBeCloseTo(52.229, 3)
    expect(bounds.west).toBeLessThan(0.12)
    expect(bounds.east).toBeGreaterThan(0.15)
  })

  it('ignores a listing far from the rest', () => {
    const bounds = boundsOfListings([CAMBRIDGE, NEARBY, LONDON])!
    expect(bounds.south).toBeCloseTo(52.191, 3)
    expect(bounds.west).toBeGreaterThan(0.1)
  })

  it('has no area for listings spread across the country, or for none', () => {
    expect(boundsOfListings([CAMBRIDGE, LONDON, LEEDS])).toBeNull()
    expect(boundsOfListings([])).toBeNull()
  })
})

describe('parsePlaces', () => {
  it('places an area at its centre, and leaves out a missing name', () => {
    expect(
      parsePlaces([
        {
          type: 'way',
          id: 7,
          center: { lat: 52.1234567, lon: 0.1 },
          tags: { landuse: 'allotments' },
        },
      ]),
    ).toEqual([{ id: 'way/7', kind: 'allotments', lat: 52.12346, lon: 0.1 }])
  })

  it('leaves out private places, except allotments', () => {
    const at = { type: 'node' as const, lat: 52, lon: 0 }
    const places = parsePlaces([
      { ...at, id: 1, tags: { amenity: 'library', access: 'private' } },
      { ...at, id: 2, tags: { landuse: 'allotments', access: 'private' } },
      { ...at, id: 3, tags: { amenity: 'library' } },
    ])
    expect(places.map((place) => place.id)).toEqual(['node/2', 'node/3'])
  })

  const library = (tags: Record<string, string>) =>
    parsePlaces([
      {
        type: 'node',
        id: 1,
        lat: 52,
        lon: 0,
        tags: { amenity: 'library', name: 'Central Library', ...tags },
      },
    ])[0]

  it('keeps the details worth showing', () => {
    expect(
      library({
        operator: 'City Council',
        'addr:housenumber': '7',
        'addr:street': 'Lion Yard',
        'addr:postcode': 'CB2 3QD',
        'contact:website': 'www.example.org/library; https://other.example',
        opening_hours: 'Mo-Fr 09:00-17:00',
        wheelchair: 'limited',
      }),
    ).toMatchObject({
      operator: 'City Council',
      address: '7 Lion Yard, CB2 3QD',
      website: 'https://www.example.org/library',
      hours: 'Mo-Fr 09:00-17:00',
      wheelchair: 'limited',
    })
  })

  it('leaves out details that add nothing or are unsafe to link to', () => {
    expect(
      library({
        operator: 'Central Library',
        website: 'javascript:alert(1)',
        wheelchair: 'designated',
        'addr:postcode': 'CB2 3QD',
      }),
    ).toStrictEqual({
      id: 'node/1',
      kind: 'library',
      name: 'Central Library',
      lat: 52,
      lon: 0,
    })
  })
})
