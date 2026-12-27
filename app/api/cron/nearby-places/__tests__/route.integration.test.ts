import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { FEATURES } from '@helpers/features'
import { createListing, createWeb } from '../../../../../test/factories'
import { params, request } from '../../../../../test/http'
import { GET as getCyclePaths } from '../../../webs/[slug]/cycle-paths/route'
import { GET } from '../../../webs/[slug]/nearby-places/route'
import { POST } from '../route'

const SECRET = 'test-cron-secret'
const DAY_MS = 24 * 60 * 60 * 1000

const overpass = vi.fn<typeof fetch>()
const LIBRARY = {
  type: 'node',
  id: 1,
  lat: 52.2,
  lon: 0.12,
  tags: { amenity: 'library', name: 'Central Library' },
}
const SAVED = {
  id: 'node/1',
  kind: 'library',
  name: 'Central Library',
  lat: 52.2,
  lon: 0.12,
}

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', SECRET)
  vi.stubGlobal('fetch', overpass)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  overpass.mockReset()
  overpass.mockImplementation(() =>
    Promise.resolve(Response.json({ elements: [LIBRARY] })),
  )
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function createMappedWeb(
  slug: string,
  overrides: Parameters<typeof createWeb>[0] = {},
) {
  const web = await createWeb({ slug, ...overrides })
  await prisma.webFeature.create({
    data: { webId: web.id, feature: FEATURES.showMap, enabled: true },
  })
  const listing = await createListing(web.id)
  await prisma.listing.update({
    where: { id: listing.id },
    data: { location: { create: { latitude: 52.2, longitude: 0.12 } } },
  })
  return web
}

async function run() {
  const response = await POST(
    request('/api/cron/nearby-places', {
      method: 'POST',
      headers: { authorization: `Bearer ${SECRET}` },
    }),
  )
  return response.json()
}

async function placesOf(slug: string) {
  const response = await GET(
    request(`/api/webs/${slug}/nearby-places`),
    params({ slug }),
  )
  return (await response.json()).data
}

const makeDue = (webId: number) =>
  prisma.webNearbyPlaces.update({
    where: { webId },
    data: { refreshAfter: new Date(Date.now() - DAY_MS) },
  })

describe('POST /api/cron/nearby-places', () => {
  it('refuses a caller without the secret', async () => {
    const response = await POST(
      request('/api/cron/nearby-places', { method: 'POST' }),
    )
    expect(response.status).toBe(401)
    expect(overpass).not.toHaveBeenCalled()
  })

  it('saves the places for the web to show, and leaves them for a month', async () => {
    await createMappedWeb('cambridge')
    expect(await placesOf('cambridge')).toEqual([])

    expect(await run()).toEqual({ refreshed: ['cambridge'], failed: [] })
    expect(await placesOf('cambridge')).toEqual([SAVED])

    expect(await run()).toEqual({ refreshed: [], failed: [] })
    expect(overpass).toHaveBeenCalledTimes(1)
  })

  it('saves cycle paths apart from the places', async () => {
    await createMappedWeb('cambridge')
    const nearby = async () => {
      const response = await GET(
        request('/api/webs/cambridge/nearby-places'),
        params({ slug: 'cambridge' }),
      )
      return response.json()
    }
    const cyclePaths = async () => {
      const response = await getCyclePaths(
        request('/api/webs/cambridge/cycle-paths'),
        params({ slug: 'cambridge' }),
      )
      return (await response.json()).data
    }
    expect(await cyclePaths()).toEqual([])

    await run()
    expect(await nearby()).toEqual({ data: [SAVED], hasCyclePaths: false })

    await prisma.webNearbyPlaces.updateMany({
      data: { refreshAfter: new Date(Date.now() - DAY_MS) },
    })
    overpass.mockImplementation(() =>
      Promise.resolve(
        Response.json({
          elements: [
            LIBRARY,
            {
              type: 'way',
              id: 2,
              geometry: [
                { lat: 52.2, lon: 0.12 },
                { lat: 52.21, lon: 0.13 },
              ],
            },
          ],
        }),
      ),
    )
    await run()
    expect(await nearby()).toEqual({ data: [SAVED], hasCyclePaths: true })
    expect(await cyclePaths()).toEqual([
      [
        [52.2, 0.12],
        [52.21, 0.13],
      ],
    ])
  })

  it('skips webs whose map nobody can see or that have nothing on it', async () => {
    await createMappedWeb('unpublished', { published: false })
    await createMappedWeb('deleted', { deletedAt: new Date() })
    const noMap = await createMappedWeb('no-map')
    await prisma.webFeature.updateMany({
      where: { webId: noMap.id },
      data: { enabled: false },
    })
    const noLocations = await createMappedWeb('no-locations')
    await prisma.listing.updateMany({
      where: { placements: { some: { webId: noLocations.id } } },
      data: { locationId: null },
    })

    expect(await run()).toEqual({ refreshed: [], failed: [] })
  })

  it.each([
    ['is unavailable', () => new Response('busy', { status: 429 })],
    [
      'gives up part way',
      () =>
        Response.json({
          elements: [],
          remark: 'runtime error: Query timed out in "query" at line 1',
        }),
    ],
  ])('keeps the places it had when Overpass %s', async (_reason, respond) => {
    const web = await createMappedWeb('cambridge')
    await run()
    await makeDue(web.id)

    overpass.mockImplementation(() => Promise.resolve(respond()))
    expect(await run()).toEqual({ refreshed: [], failed: ['cambridge'] })
    expect(await placesOf('cambridge')).toEqual([SAVED])
    // Not tried again until tomorrow
    expect(await run()).toEqual({ refreshed: [], failed: [] })
  })

  it('takes a few webs at a time, starting with those that have none', async () => {
    const first = await createMappedWeb('web-0')
    await run()
    await makeDue(first.id)
    for (let i = 1; i <= 5; i++) await createMappedWeb(`web-${i}`)

    expect((await run()).refreshed).toEqual([
      'web-1',
      'web-2',
      'web-3',
      'web-4',
      'web-5',
    ])
    expect((await run()).refreshed).toEqual(['web-0'])
  })

  it('leaves the rest for the next run when Overpass is slow', async () => {
    await createMappedWeb('web-1')
    await createMappedWeb('web-2')
    const start = Date.now()
    overpass.mockImplementationOnce(() => {
      vi.spyOn(Date, 'now').mockReturnValue(start + 30_000)
      return Promise.resolve(Response.json({ elements: [LIBRARY] }))
    })

    expect((await run()).refreshed).toEqual(['web-1'])
    vi.mocked(Date.now).mockRestore()
    expect((await run()).refreshed).toEqual(['web-2'])
  })

  it("doesn't count as activity on the web", async () => {
    const web = await createMappedWeb('cambridge')
    const updatedAt = async () =>
      (await prisma.web.findUniqueOrThrow({ where: { id: web.id } })).updatedAt
    const before = await updatedAt()
    await run()
    expect(await updatedAt()).toEqual(before)
  })
})
