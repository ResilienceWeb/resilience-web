import { revalidatePath } from 'next/cache'
import {
  createCategory,
  createListing,
  createListingEdit,
  createSharedTag,
  createTag,
  createUser,
  createWeb,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import {
  DELETE as deleteCategory,
  PATCH as patchCategory,
} from '../categories/[id]/route.ts'
import { POST as applyEdit } from '../listing/[id]/apply-edit/route.ts'
import {
  DELETE as detachListing,
  POST as shareListing,
} from '../listing/[id]/share/route.ts'
import {
  DELETE as deleteListing,
  PUT as putListing,
} from '../listings/[slug]/route.ts'
import { DELETE as deleteTag, PATCH as patchTag } from '../tags/[id]/route.ts'
import { DELETE as removeTagFromWeb } from '../tags/[id]/web/route.ts'
import { DELETE as deleteWeb } from '../webs/[slug]/delete/route.ts'
import { POST as publishWeb } from '../webs/[slug]/publish/route.ts'
import { PUT as putWeb } from '../webs/[slug]/route.ts'
import { POST as unpublishWeb } from '../webs/[slug]/unpublish/route.ts'

/**
 * Listing pages are cached until something revalidates them, so each change has
 * to name every page it alters. A listing's pages in different webs link to
 * each other, so a change to one placement alters the others.
 */

const refreshedPaths = () =>
  vi
    .mocked(revalidatePath)
    .mock.calls.map(([path]) => path)
    .toSorted((a, b) => a.localeCompare(b))

const SHARED_LISTING_PATHS = [
  '/bath',
  '/bath/food-hub-bath',
  '/bristol',
  '/bristol/food-hub',
]

/**
 * Food Hub is placed in both Bristol and Bath. Bike Kitchen is only in Bristol,
 * and nothing that concerns Food Hub alone should refresh its page. Leeds is
 * not involved in anything.
 */
async function scenario() {
  const bristol = await createWeb({ slug: 'bristol' })
  const bath = await createWeb({ slug: 'bath' })
  const leeds = await createWeb({ slug: 'leeds' })
  const category = await createCategory(bristol.id)
  const tag = await createTag(bristol.id)
  const sharedTag = await createSharedTag({ addedTo: [bristol.id] })
  const foodHub = await createListing(bristol.id, {
    title: 'Food Hub',
    slug: 'food-hub',
    categoryId: category.id,
    tagIds: [tag.id, sharedTag.id],
  })
  await prisma.listingPlacement.create({
    data: { listingId: foodHub.id, webId: bath.id, slug: 'food-hub-bath' },
  })
  const bikeKitchen = await createListing(bristol.id, { slug: 'bike-kitchen' })
  await createListing(leeds.id, { slug: 'leeds-listing' })
  return {
    bristol,
    bath,
    leeds,
    category,
    tag,
    sharedTag,
    foodHub,
    bikeKitchen,
  }
}

const relate = (listingId: number, relatedId: number) =>
  prisma.listing.update({
    where: { id: listingId },
    data: {
      relations: { connect: { id: relatedId } },
      relationOf: { connect: { id: relatedId } },
    },
  })

const listingForm = (fields: Record<string, string>) => {
  const form = new FormData()
  Object.entries({
    title: 'Food Hub',
    slug: 'food-hub',
    website: '',
    description: 'A food hub',
    email: '',
    tags: '',
    removedTags: '',
    relations: '',
    removedRelations: '',
    seekingVolunteers: 'false',
    inactive: 'false',
    noPhysicalLocation: 'false',
    removeLocation: 'false',
    ...fields,
  }).forEach(([key, value]) => form.set(key, value))
  return form
}

const editListing = (
  listingId: number,
  webId: number,
  fields: Record<string, string> = {},
) =>
  putListing(
    request('/api/listings/food-hub', {
      method: 'PUT',
      body: listingForm({
        id: String(listingId),
        webId: String(webId),
        ...fields,
      }),
    }),
  )

beforeEach(async () => {
  vi.mocked(revalidatePath).mockClear()
  const admin = await createUser({ role: 'admin' })
  signInAs({ id: admin.id, email: admin.email, role: 'admin' })
})

describe('listing changes', () => {
  it('approving an edit refreshes every placement', async () => {
    const { bristol, foodHub } = await scenario()
    const proposer = await createUser()
    const edit = await createListingEdit(bristol.id, foodHub.id, proposer.id)

    const response = await applyEdit(
      request(`/api/listing/${foodHub.id}/apply-edit`, {
        method: 'POST',
        body: { listingEditId: edit.id },
      }),
      params({ id: String(foodHub.id) }),
    )

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('marking a listing inactive refreshes every placement', async () => {
    const { bristol, foodHub } = await scenario()

    const response = await editListing(foodHub.id, bristol.id, {
      inactive: 'true',
    })

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('changing the address refreshes the old one as well as the new', async () => {
    const { bristol, foodHub } = await scenario()

    await editListing(foodHub.id, bristol.id, { slug: 'community-food-hub' })

    expect(refreshedPaths()).toEqual([
      '/bath',
      '/bath/food-hub-bath',
      '/bristol',
      '/bristol/community-food-hub',
      '/bristol/food-hub',
    ])
  })

  it('refreshes the pages that show it as a related listing', async () => {
    const { bristol, foodHub, bikeKitchen } = await scenario()
    await relate(foodHub.id, bikeKitchen.id)

    await editListing(foodHub.id, bristol.id)

    expect(refreshedPaths()).toContain('/bristol/bike-kitchen')
  })

  it('refreshes a listing that stops being related', async () => {
    const { bristol, foodHub, bikeKitchen } = await scenario()
    await relate(foodHub.id, bikeKitchen.id)

    await editListing(foodHub.id, bristol.id, {
      removedRelations: String(bikeKitchen.id),
    })

    expect(refreshedPaths()).toContain('/bristol/bike-kitchen')
  })

  it('skips a related listing in a web the listing is not in', async () => {
    const { bristol, leeds, foodHub } = await scenario()
    const elsewhere = await createListing(leeds.id, { slug: 'elsewhere' })
    await relate(foodHub.id, elsewhere.id)

    await editListing(foodHub.id, bristol.id)

    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('removing a listing from a web refreshes every placement', async () => {
    const { bristol } = await scenario()

    const response = await deleteListing(
      request('/api/listings/food-hub', {
        method: 'DELETE',
        body: { webId: bristol.id },
      }),
      params({ slug: 'food-hub' }),
    )

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('detaching a shared listing refreshes every placement', async () => {
    const { bath, foodHub } = await scenario()

    const response = await detachListing(
      request(`/api/listing/${foodHub.id}/share?webId=${bath.id}`, {
        method: 'DELETE',
      }),
      params({ id: String(foodHub.id) }),
    )

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('sharing a listing refreshes the existing placements and the new one', async () => {
    const { leeds, foodHub } = await scenario()

    const response = await shareListing(
      request(`/api/listing/${foodHub.id}/share`, {
        method: 'POST',
        body: { webId: leeds.id, slug: 'food-hub-leeds' },
      }),
      params({ id: String(foodHub.id) }),
    )

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual([
      ...SHARED_LISTING_PATHS,
      '/leeds',
      '/leeds/food-hub-leeds',
    ])
  })
})

describe('web changes', () => {
  const WEB_PATHS = [
    '/',
    '/bath',
    '/bath/food-hub-bath',
    '/bristol',
    '/bristol/bike-kitchen',
    '/bristol/food-hub',
  ]
  const bristolRequest = (method: string, body?: FormData) =>
    [
      request('/api/webs/bristol', { method, body }),
      params({ slug: 'bristol' }),
    ] as const

  const webForm = () => {
    const form = new FormData()
    Object.entries({
      title: 'Greater Bristol',
      published: 'true',
      contactEmail: '',
      description: '',
      relatedWebIds: '',
    }).forEach(([key, value]) => form.set(key, value))
    return form
  }

  it.each([
    ['publishing', () => publishWeb(...bristolRequest('POST'))],
    ['unpublishing', () => unpublishWeb(...bristolRequest('POST'))],
    ['deleting', () => deleteWeb(...bristolRequest('DELETE'))],
    ['editing', () => putWeb(...bristolRequest('PUT', webForm()))],
  ])(
    '%s a web refreshes its listings in every web',
    async (_change, makeChange) => {
      await scenario()

      const response = await makeChange()

      expect(response.status).toBe(200)
      expect(refreshedPaths()).toEqual(WEB_PATHS)
    },
  )

  it('refreshes the home page of a web that lists it as related', async () => {
    const { bristol, leeds } = await scenario()
    await prisma.web.update({
      where: { id: leeds.id },
      data: { relations: { connect: { id: bristol.id } } },
    })

    await unpublishWeb(...bristolRequest('POST'))

    expect(refreshedPaths()).toEqual([...WEB_PATHS, '/leeds'])
  })
})

describe('category and tag changes', () => {
  const idRequest = (method: string, id: number, body?: unknown) =>
    [
      request(`/api/resource/${id}`, { method, body }),
      params({ id: String(id) }),
    ] as const

  type Scenario = Awaited<ReturnType<typeof scenario>>

  it.each<[string, (s: Scenario) => Promise<Response>]>([
    [
      'editing a category',
      ({ category }) =>
        patchCategory(...idRequest('PATCH', category.id, { label: 'Food' })),
    ],
    [
      'deleting a category',
      ({ category }) => deleteCategory(...idRequest('DELETE', category.id)),
    ],
    [
      'editing a tag',
      ({ tag }) => patchTag(...idRequest('PATCH', tag.id, { label: 'Free' })),
    ],
    ['deleting a tag', ({ tag }) => deleteTag(...idRequest('DELETE', tag.id))],
    [
      'removing a shared tag from a web',
      ({ sharedTag, bristol }) =>
        removeTagFromWeb(
          ...idRequest('DELETE', sharedTag.id, { webId: bristol.id }),
        ),
    ],
  ])('%s refreshes the listings that show it', async (_change, makeChange) => {
    const response = await makeChange(await scenario())

    expect(response.status).toBe(200)
    expect(refreshedPaths()).toEqual(SHARED_LISTING_PATHS)
  })

  it('refreshes the web home page when no listing uses the shared tag', async () => {
    const { bristol } = await scenario()
    const unused = await createSharedTag({ addedTo: [bristol.id] })

    await removeTagFromWeb(
      ...idRequest('DELETE', unused.id, { webId: bristol.id }),
    )

    expect(refreshedPaths()).toEqual(['/bristol'])
  })
})
