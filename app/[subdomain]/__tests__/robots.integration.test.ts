import { createCategory, createListing, createWeb } from '@/test/factories'
import { describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { generateMetadata as listingMetadata } from '../[slug]/page'
import { generateMetadata as webMetadata } from '../page'
import { generateMetadata as aboutMetadata } from '../web/page'

const NOINDEX = { index: false }

async function createHub(
  webSlug: string,
  { published = true, inactive = false } = {},
) {
  const web = await createWeb({ slug: webSlug, published })
  const { id: categoryId } = await createCategory(web.id)
  return createListing(web.id, { slug: 'hub', categoryId, inactive })
}

async function listingRobots(subdomain: string) {
  const params = Promise.resolve({ subdomain, slug: 'hub' })
  return (await listingMetadata({ params })).robots
}

describe('what search engines may index', () => {
  it.each([
    { published: true, robots: undefined },
    { published: false, robots: NOINDEX },
  ])(
    "a web's pages, when published is $published",
    async ({ published, robots }) => {
      await createWeb({ slug: 'bristol', published })
      const props = { params: Promise.resolve({ subdomain: 'bristol' }) }

      expect((await webMetadata(props)).robots).toEqual(robots)
      expect((await aboutMetadata(props)).robots).toEqual(robots)
    },
  )

  it('a live listing, but not an inactive one', async () => {
    await createHub('bristol')
    await createHub('bath', { inactive: true })

    expect(await listingRobots('bristol')).toBeUndefined()
    expect(await listingRobots('bath')).toEqual(NOINDEX)
  })

  it('a listing in an unpublished web only if a published one has it too', async () => {
    const unshared = await createHub('draft', { published: false })
    expect(await listingRobots('draft')).toEqual(NOINDEX)

    const bath = await createWeb({ slug: 'bath' })
    await prisma.listingPlacement.create({
      data: {
        listingId: unshared.id,
        webId: bath.id,
        slug: 'hub',
        categoryId: (await createCategory(bath.id)).id,
      },
    })
    expect(await listingRobots('draft')).toBeUndefined()
  })
})
