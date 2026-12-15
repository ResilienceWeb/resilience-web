import { createCategory, createListing, createWeb } from '@/test/factories'
import { params, request } from '@/test/http'
import { describe, expect, it, vi } from 'vitest'
import { GET } from '../[slug]/descriptions/route.ts'

const get = (slug: string) =>
  GET(request(`/api/webs/${slug}/descriptions`), params({ slug }))

describe('GET /api/webs/[slug]/descriptions', () => {
  it("returns the descriptions of the listings the web's page shows, by slug", async () => {
    const web = await createWeb({ slug: 'bristol' })
    const other = await createWeb({ slug: 'bath' })
    const category = await createCategory(web.id)
    const otherCategory = await createCategory(other.id)

    await createListing(web.id, {
      slug: 'repair-cafe',
      categoryId: category.id,
      description: '<p>Fixes things</p>',
    })
    await createListing(web.id, {
      slug: 'pending',
      categoryId: category.id,
      description: 'Awaiting approval',
      pending: true,
    })
    await createListing(web.id, {
      slug: 'inactive',
      categoryId: category.id,
      description: 'Closed down',
      inactive: true,
    })
    await createListing(web.id, {
      slug: 'uncategorised',
      description: 'Not on the page',
    })
    await createListing(other.id, {
      slug: 'elsewhere',
      categoryId: otherCategory.id,
      description: 'In another web',
    })

    const response = await get('bristol')

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      data: { 'repair-cafe': '<p>Fixes things</p>' },
    })
  })

  it('returns nothing for a deleted web', async () => {
    const web = await createWeb({ slug: 'gone', deletedAt: new Date() })
    const category = await createCategory(web.id)
    await createListing(web.id, {
      categoryId: category.id,
      description: 'Still in the database',
    })

    const response = await get('gone')

    expect(await response.json()).toEqual({ data: {} })
  })

  it('404s for a slug that cannot be a web', async () => {
    const response = await get('not a slug')

    expect(response.status).toBe(404)
  })

  it("returns the Transition page's descriptions from Transition Network's feed", async () => {
    const initiative = (title: string, description: string) => ({
      id: 1,
      title,
      description,
      countries: 'France',
      location: {},
      contact: {},
    })
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      Response.json({
        body: [
          initiative('Transition Town Totnes', '<p>The first one</p>'),
          initiative('Transition Town Totnes', '<p>A duplicate</p>'),
          initiative('Quiet Group', ''),
        ],
      }),
    )

    const response = await get('transition')

    expect(await response.json()).toEqual({
      data: { 'transition-town-totnes': '<p>The first one</p>' },
    })
  })
})
