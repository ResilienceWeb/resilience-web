import {
  createListing,
  createListingEdit,
  createSharedTag,
  createTag,
  createUser,
  createUserWithWebAccess,
  createWeb,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import deleteImage from '@helpers/deleteImage'
import { sendEmail } from '@helpers/email'
import { DELETE, GET, PUT } from '../[slug]/route.ts'

const listingForm = (fields: Record<string, string> = {}) => {
  const form = new FormData()
  form.set('title', 'Food Hub')
  form.set('slug', 'food-hub')
  form.set('website', '')
  form.set('description', 'A food hub')
  form.set('email', '')
  form.set('tags', '')
  form.set('removedTags', '')
  form.set('relations', '')
  form.set('removedRelations', '')
  form.set('seekingVolunteers', 'false')
  form.set('inactive', 'false')
  form.set('noPhysicalLocation', 'false')
  form.set('removeLocation', 'false')
  Object.entries(fields).forEach(([key, value]) => form.set(key, value))
  return form
}

// PUT identifies the listing from the form's `id`, not from the URL segment,
// so it takes no params.
const put = (slug: string, form: FormData) =>
  PUT(request(`/api/listings/${slug}`, { method: 'PUT', body: form }))

const del = (slug: string, webId: number) =>
  DELETE(
    request(`/api/listings/${slug}`, { method: 'DELETE', body: { webId } }),
    params({ slug }),
  )

const get = (slug: string, webSlug: string) =>
  GET(request(`/api/listings/${slug}?web=${webSlug}`), params({ slug }))

describe('GET /api/listings/[slug]', () => {
  // A web whose slug merely contains another's ("south-cambridgeshire" holds
  // "cambridge") once matched too, so the admin form loaded that web's listing.
  it('returns the listing in the named web, not one whose slug contains it', async () => {
    signInAs({ id: 'admin', email: 'admin@example.com', role: 'admin' })
    const cambridge = await createWeb({ slug: 'cambridge' })
    const southCambs = await createWeb({ slug: 'south-cambridgeshire' })
    await createListing(southCambs.id, {
      title: 'Other',
      slug: 'cam-conservators',
    })
    const listing = await createListing(cambridge.id, {
      title: 'Cam Conservators',
      slug: 'cam-conservators',
    })

    const { listing: found } = await (
      await get('cam-conservators', 'cambridge')
    ).json()

    expect(found.id).toBe(listing.id)
  })

  describe('who proposed it', () => {
    const proposedListing = async () => {
      const web = await createWeb({ slug: 'bristol' })
      const listing = await createListing(web.id, { slug: 'food-hub' })
      const proposer = await createUser()
      await prisma.listing.update({
        where: { id: listing.id },
        data: { pending: true, proposerId: proposer.id },
      })
      return { web, proposer }
    }

    it('is hidden from visitors and from editors of other webs', async () => {
      const { proposer } = await proposedListing()

      expect(await (await get('food-hub', 'bristol')).text()).not.toContain(
        proposer.email,
      )

      const otherWeb = await createWeb({ slug: 'cambridge' })
      const { user } = await createUserWithWebAccess(
        otherWeb.id,
        WebRole.EDITOR,
      )
      signInAs({ id: user.id, email: user.email })

      expect(await (await get('food-hub', 'bristol')).text()).not.toContain(
        proposer.email,
      )
    })

    it("gives the web's editors the email address and nothing more", async () => {
      const { web, proposer } = await proposedListing()
      const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
      signInAs({ id: user.id, email: user.email })

      const { listing } = await (await get('food-hub', 'bristol')).json()

      expect(listing.proposer).toEqual({ email: proposer.email })
    })
  })
})

describe('approving a proposed listing', () => {
  const setup = async ({ pending }: { pending: boolean }) => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, { slug: 'food-hub', pending })
    const proposer = await createUser()
    await prisma.listing.update({
      where: { id: listing.id },
      data: { proposerId: proposer.id },
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })
    const save = () =>
      put(
        'food-hub',
        listingForm({ id: String(listing.id), webId: String(web.id) }),
      )
    return { listing, proposer, save }
  }

  const emailsTo = (email: string | null) =>
    vi.mocked(sendEmail).mock.calls.filter(([sent]) => sent.to === email)

  it('publishes it and tells the proposer once, however often it is saved', async () => {
    const { listing, proposer, save } = await setup({ pending: true })

    expect((await save()).status).toBe(200)
    expect((await save()).status).toBe(200)

    expect(
      (await prisma.listing.findUnique({ where: { id: listing.id } }))?.pending,
    ).toBe(false)
    expect(emailsTo(proposer.email)).toHaveLength(1)
  })

  it('still succeeds when the email cannot be sent', async () => {
    const { save } = await setup({ pending: true })
    vi.mocked(sendEmail).mockRejectedValueOnce(new Error('Resend is down'))

    expect((await save()).status).toBe(200)
  })

  it('sends nothing when the listing was already live', async () => {
    const { proposer, save } = await setup({ pending: false })

    expect((await save()).status).toBe(200)

    expect(emailsTo(proposer.email)).toHaveLength(0)
  })
})

describe('PUT /api/listings/[slug]', () => {
  // The form doesn't send the date; featuring has its own button.
  it('keeps a featured listing featured when its details are saved', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const featured = new Date('2030-01-01T00:00:00Z')
    const listing = await createListing(web.id, { slug: 'food-hub', featured })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({ id: String(listing.id), webId: String(web.id) }),
    )

    expect(response.status).toBe(200)
    const placement = await prisma.listingPlacement.findFirstOrThrow({
      where: { listingId: listing.id },
    })
    expect(placement.featured).toEqual(featured)
  })

  it('rejects an anonymous caller and leaves the listing alone', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })

    const response = await put(
      'food-hub',
      listingForm({ id: String(listing.id), webId: String(web.id) }),
    )

    expect(response.status).toBe(403)
    expect(
      (await prisma.listing.findUnique({ where: { id: listing.id } }))?.title,
    ).toBe('Original')
  })

  it('rejects an editor of a different web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(otherWeb.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({ id: String(listing.id), webId: String(web.id) }),
    )

    expect(response.status).toBe(403)
    expect(
      (await prisma.listing.findUnique({ where: { id: listing.id } }))?.title,
    ).toBe('Original')
  })

  it('rejects a webId the caller owns when the listing is not in that web', async () => {
    // `prisma.listing.update` is keyed on the listing alone, so passing a web
    // you *can* edit was a way to reach a listing you cannot.
    const web = await createWeb({ slug: 'bristol' })
    const theirListing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const myWeb = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(myWeb.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({ id: String(theirListing.id), webId: String(myWeb.id) }),
    )

    expect(response.status).toBe(404)
    expect(
      (await prisma.listing.findUnique({ where: { id: theirListing.id } }))
        ?.title,
    ).toBe('Original')
  })

  it('turns away a category that is not a number and leaves the listing alone', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({
        id: String(listing.id),
        webId: String(web.id),
        title: 'Changed',
        category: 'food',
      }),
    )

    expect(response.status).toBe(400)
    expect(
      (await prisma.listing.findUnique({ where: { id: listing.id } }))?.title,
    ).toBe('Original')
  })

  it('lets an editor of the web update the listing', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({
        id: String(listing.id),
        webId: String(web.id),
        title: 'Bristol Food Hub',
      }),
    )

    expect(response.status).toBe(200)
    expect(
      (await prisma.listing.findUnique({ where: { id: listing.id } }))?.title,
    ).toBe('Bristol Food Hub')
  })

  it('lets a global admin update a listing in any web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const admin = await createUser({ role: 'admin' })
    signInAs({ id: admin.id, email: admin.email, role: 'admin' })

    const response = await put(
      'food-hub',
      listingForm({
        id: String(listing.id),
        webId: String(web.id),
        title: 'Renamed',
      }),
    )

    expect(response.status).toBe(200)
  })

  it('resolves the web itself when the form omits webId', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, {
      title: 'Original',
      slug: 'food-hub',
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await put(
      'food-hub',
      listingForm({ id: String(listing.id) }),
    )

    expect(response.status).toBe(200)
  })
})

describe('PUT /api/listings/[slug] tags', () => {
  it("adds this web's tags and the shared tags it has added, and nothing else", async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const ours = await createTag(web.id, { label: 'Ours' })
    const theirs = await createTag(otherWeb.id, { label: 'Theirs' })
    const shared = await createSharedTag({ label: 'Shared', addedTo: [web.id] })
    const notAdded = await createSharedTag({ label: 'Not added' })
    const retired = await createSharedTag({
      label: 'Retired',
      retiredAt: new Date(),
      addedTo: [web.id],
    })
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    await put(
      'food-hub',
      listingForm({
        id: String(listing.id),
        webId: String(web.id),
        tags: [ours, theirs, shared, notAdded, retired]
          .map((t) => t.id)
          .join(','),
      }),
    )

    const placement = await prisma.listingPlacement.findFirst({
      where: { listingId: listing.id },
      include: { tags: { orderBy: { id: 'asc' } } },
    })
    expect(placement?.tags.map((t) => t.label)).toEqual(['Ours', 'Shared'])
  })

  it('keeps a retired shared tag the listing already has', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const retired = await createSharedTag({
      label: 'Retired',
      retiredAt: new Date(),
    })
    const listing = await createListing(web.id, {
      slug: 'food-hub',
      tagIds: [retired.id],
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    await put(
      'food-hub',
      listingForm({
        id: String(listing.id),
        webId: String(web.id),
        tags: String(retired.id),
      }),
    )

    const placement = await prisma.listingPlacement.findFirst({
      where: { listingId: listing.id },
      include: { tags: true },
    })
    expect(placement?.tags.map((t) => t.label)).toEqual(['Retired'])
  })
})

describe('DELETE /api/listings/[slug]', () => {
  it('rejects an anonymous caller and keeps the listing', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createListing(web.id, { slug: 'food-hub' })

    const response = await del('food-hub', web.id)

    expect(response.status).toBe(403)
    expect(await prisma.listing.count()).toBe(1)
  })

  it('rejects an editor of a different web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createListing(web.id, { slug: 'food-hub' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(otherWeb.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await del('food-hub', web.id)

    expect(response.status).toBe(403)
    expect(await prisma.listing.count()).toBe(1)
  })

  it('lets an editor of the web delete it', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createListing(web.id, { slug: 'food-hub' })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await del('food-hub', web.id)

    expect(response.status).toBe(200)
    expect(await prisma.listing.count()).toBe(0)
  })

  it('deletes a listing that has proposed edits, along with the edits', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    await createListingEdit(web.id, listing.id, user.id, {
      image: 'proposed.png',
    })
    signInAs({ id: user.id, email: user.email })

    const response = await del('food-hub', web.id)

    expect(response.status).toBe(200)
    expect(await prisma.listing.count()).toBe(0)
    expect(await prisma.listingEdit.count()).toBe(0)
    expect(vi.mocked(deleteImage)).toHaveBeenCalledWith('proposed.png')
  })
})
