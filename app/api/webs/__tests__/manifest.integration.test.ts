import { createWeb } from '@/test/factories'
import { params, request } from '@/test/http'
import { describe, expect, it } from 'vitest'
import { GET } from '../[slug]/manifest/route.ts'

const get = (slug: string) =>
  GET(request(`/api/webs/${slug}/manifest`), params({ slug }))

describe('GET /api/webs/[slug]/manifest', () => {
  it('names the web and opens it at its own address', async () => {
    await createWeb({ slug: 'bristol', title: 'Bristol' })

    const response = await get('bristol')

    expect(response.status).toBe(200)
    expect(response.headers.get('Content-Type')).toBe(
      'application/manifest+json',
    )
    expect(await response.json()).toMatchObject({
      name: 'Bristol Resilience Web',
      short_name: 'Bristol',
      start_url: 'https://bristol.resilienceweb.org.uk/',
    })
  })

  it('404s for a deleted web', async () => {
    await createWeb({ slug: 'gone', deletedAt: new Date() })

    expect((await get('gone')).status).toBe(404)
  })

  it('404s for a slug that cannot be a web', async () => {
    expect((await get('not a slug')).status).toBe(404)
  })
})
