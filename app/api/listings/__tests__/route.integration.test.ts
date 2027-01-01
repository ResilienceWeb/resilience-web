import { verifyRecaptcha } from '@/lib/verify-recaptcha'
import {
  createCategory,
  createListing,
  createListingEdit,
  createSharedTag,
  createTag,
  createUser,
  createUserWithWebAccess,
  createWeb,
} from '@/test/factories'
import { request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it, vi } from 'vitest'
import prisma from '@prisma-rw'
import { sendEmail } from '@helpers/email'
import uploadImage from '@helpers/uploadImage'
import { GET, POST } from '../route.ts'

const newListingForm = (fields: Record<string, string> = {}) => {
  const form = new FormData()
  form.set('title', 'Food Hub')
  form.set('slug', 'food-hub')
  form.set('description', 'A food hub')
  form.set('email', '')
  form.set('website', '')
  form.set('tags', '')
  form.set('relations', '')
  form.set('seekingVolunteers', 'false')
  Object.entries(fields).forEach(([key, value]) => form.set(key, value))
  return form
}

const post = (form: FormData) =>
  POST(request('/api/listings', { method: 'POST', body: form }))

describe('GET /api/listings', () => {
  it('refuses to return every listing in every web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createListing(web.id, { title: 'Food Hub', slug: 'food-hub' })

    const response = await GET(request('/api/listings'))

    expect(response.status).toBe(400)
  })

  it('returns the listings of the web it was asked for', async () => {
    signInAs({ id: 'admin', email: 'admin@example.com', role: 'admin' })
    const bristol = await createWeb({ slug: 'bristol' })
    const cambridge = await createWeb({ slug: 'cambridge' })
    await createListing(bristol.id, { title: 'Food Hub', slug: 'food-hub' })
    await createListing(cambridge.id, { title: 'Bike Kitchen' })

    const response = await GET(request('/api/listings?web=bristol'))

    expect(response.status).toBe(200)
    const { listings } = await response.json()
    expect(listings.map((l: { title: string }) => l.title)).toEqual([
      'Food Hub',
    ])
  })

  it('says which other webs each listing is also in, leaving out deleted ones', async () => {
    signInAs({ id: 'admin', email: 'admin@example.com', role: 'admin' })
    const bristol = await createWeb({ slug: 'bristol' })
    const { id: listingId } = await createListing(bristol.id)
    for (const web of [
      { slug: 'cardiff', title: 'Cardiff' },
      { slug: 'bath', title: 'Bath' },
      { slug: 'leeds', title: 'Leeds', deletedAt: new Date() },
    ]) {
      const { id: webId } = await createWeb(web)
      await prisma.listingPlacement.create({
        data: { listingId, webId, slug: `in-${web.slug}` },
      })
    }

    const response = await GET(request('/api/listings?web=bristol'))

    const { listings } = await response.json()
    expect(
      listings[0].sharedWith.map(
        (s: { web: { title: string } }) => s.web.title,
      ),
    ).toEqual(['Bath', 'Cardiff'])
  })

  it('only counts the pending edits suggested in the web it was asked for', async () => {
    signInAs({ id: 'admin', email: 'admin@example.com', role: 'admin' })
    const bristol = await createWeb({ slug: 'bristol' })
    const cardiff = await createWeb({ slug: 'cardiff' })
    const { id: listingId } = await createListing(bristol.id)
    await prisma.listingPlacement.create({
      data: { listingId, webId: cardiff.id, slug: 'in-cardiff' },
    })
    const user = await createUser()
    await createListingEdit(cardiff.id, listingId, user.id)

    const inBristol = await (
      await GET(request('/api/listings?web=bristol'))
    ).json()
    const inCardiff = await (
      await GET(request('/api/listings?web=cardiff'))
    ).json()

    expect(inBristol.listings[0].edits).toEqual([])
    expect(inCardiff.listings[0].edits).toHaveLength(1)
  })
})

describe('POST /api/listings', () => {
  it('accepts an anonymous proposal', async () => {
    const web = await createWeb({ slug: 'bristol' })

    const response = await post(
      newListingForm({ webId: String(web.id), pending: 'true' }),
    )

    expect(response.status).toBe(201)
    expect((await prisma.listing.findFirst())?.pending).toBe(true)
  })

  it('forces an anonymous listing to be pending, whatever the form says', async () => {
    const web = await createWeb({ slug: 'bristol' })

    const response = await post(
      newListingForm({ webId: String(web.id), pending: 'false' }),
    )

    expect(response.status).toBe(201)
    expect((await prisma.listing.findFirst())?.pending).toBe(true)
  })

  it('forces a signed-in stranger to be pending', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const stranger = await createUser()
    signInAs({ id: stranger.id, email: stranger.email })

    await post(newListingForm({ webId: String(web.id), pending: 'false' }))

    expect((await prisma.listing.findFirst())?.pending).toBe(true)
  })

  it('lets an editor of the web publish straight away', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await post(
      newListingForm({ webId: String(web.id), pending: 'false' }),
    )

    expect(response.status).toBe(201)
    expect((await prisma.listing.findFirst())?.pending).toBe(false)
  })

  it('records the signed-in user as proposer, not whoever the form names', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const stranger = await createUser()
    const someoneElse = await createUser()
    signInAs({ id: stranger.id, email: stranger.email })

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'true',
        proposerId: someoneElse.id,
      }),
    )

    expect((await prisma.listing.findFirst())?.proposerId).toBe(stranger.id)
  })

  it('ignores a featured date on a proposal', async () => {
    const web = await createWeb({ slug: 'bristol' })

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'false',
        featured: new Date('2026-01-01').toISOString(),
      }),
    )

    const placement = await prisma.listingPlacement.findFirst()
    expect(placement?.featured).toBeNull()
  })

  it('ignores a category belonging to another web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const theirCategory = await createCategory(otherWeb.id)

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'true',
        category: String(theirCategory.id),
      }),
    )

    expect((await prisma.listingPlacement.findFirst())?.categoryId).toBeNull()
  })

  it('ignores tags belonging to another web', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const theirTag = await createTag(otherWeb.id)

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'true',
        tags: String(theirTag.id),
      }),
    )

    const placement = await prisma.listingPlacement.findFirst({
      include: { tags: true },
    })
    expect(placement?.tags).toEqual([])
  })

  it("accepts a shared tag the web has added, but not one it hasn't or a retired one", async () => {
    const web = await createWeb({ slug: 'bristol' })
    const free = await createSharedTag({ label: 'Free', addedTo: [web.id] })
    const notAdded = await createSharedTag({ label: 'Cycling' })
    const retired = await createSharedTag({
      retiredAt: new Date(),
      addedTo: [web.id],
    })

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'true',
        tags: `${free.id},${notAdded.id},${retired.id}`,
      }),
    )

    const placement = await prisma.listingPlacement.findFirst({
      include: { tags: true },
    })
    expect(placement?.tags.map((t) => t.label)).toEqual(['Free'])
  })

  it('does not let a proposal relate itself to an existing listing', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const existing = await createListing(web.id)

    await post(
      newListingForm({
        webId: String(web.id),
        pending: 'true',
        relations: String(existing.id),
      }),
    )

    const related = await prisma.listing.findUnique({
      where: { id: existing.id },
      include: { relations: true },
    })
    expect(related?.relations).toEqual([])
  })

  it('turns away socials that are not valid JSON instead of failing in Prisma', async () => {
    const web = await createWeb({ slug: 'bristol' })

    const response = await post(
      newListingForm({ webId: String(web.id), socials: '[{"platform":' }),
    )

    expect(response.status).toBe(400)
    expect(await prisma.listing.count()).toBe(0)
  })

  it('turns away a social link that is not a URL', async () => {
    const web = await createWeb({ slug: 'bristol' })

    const response = await post(
      newListingForm({
        webId: String(web.id),
        socials: JSON.stringify([{ platform: 'instagram', url: 'foodhub' }]),
      }),
    )

    expect(response.status).toBe(400)
    expect(await prisma.listing.count()).toBe(0)
  })

  it('says the link is taken when the web already has a listing at that slug', async () => {
    const web = await createWeb({ slug: 'bristol' })
    await createListing(web.id, { slug: 'food-hub' })

    const response = await post(
      newListingForm({ webId: String(web.id), slug: 'food-hub' }),
    )

    expect(response.status).toBe(409)
    expect((await response.json()).error).toMatch(/already/i)
    expect(await prisma.listing.count()).toBe(1)
  })

  it('404s for a soft-deleted web instead of creating an orphan', async () => {
    const web = await createWeb({ slug: 'bristol', deletedAt: new Date() })

    const response = await post(
      newListingForm({ webId: String(web.id), pending: 'true' }),
    )

    expect(response.status).toBe(404)
    expect(await prisma.listing.count()).toBe(0)
  })

  describe('protection from abuse', () => {
    const propose = (webId: number, n: number) =>
      post(newListingForm({ webId: String(webId), slug: `food-hub-${n}` }))

    it('takes ten proposals from one person, then refuses only them', async () => {
      const web = await createWeb({ slug: 'bristol' })
      const stranger = await createUser()
      signInAs({ id: stranger.id, email: stranger.email })

      for (let n = 1; n <= 10; n++) {
        expect((await propose(web.id, n)).status, `proposal ${n}`).toBe(201)
      }
      expect((await propose(web.id, 11)).status).toBe(429)
      expect(await prisma.listing.count()).toBe(10)

      const neighbour = await createUser()
      signInAs({ id: neighbour.id, email: neighbour.email })
      expect((await propose(web.id, 12)).status).toBe(201)
    })

    it('limits anonymous proposals too', async () => {
      const web = await createWeb({ slug: 'bristol' })

      for (let n = 1; n <= 10; n++) await propose(web.id, n)

      expect((await propose(web.id, 11)).status).toBe(429)
    })

    it('stores, uploads and emails nothing when reCAPTCHA fails', async () => {
      vi.mocked(verifyRecaptcha).mockResolvedValueOnce(false)
      vi.mocked(sendEmail).mockClear()
      vi.mocked(uploadImage).mockClear()
      const web = await createWeb({ slug: 'bristol' })
      await createUserWithWebAccess(web.id, WebRole.OWNER)
      const form = newListingForm({ webId: String(web.id) })
      form.set('image', new File(['x'], 'x.png', { type: 'image/png' }))

      const response = await post(form)

      expect(response.status).toBe(403)
      expect(await prisma.listing.count()).toBe(0)
      expect(uploadImage).not.toHaveBeenCalled()
      expect(sendEmail).not.toHaveBeenCalled()
    })

    it("never limits or challenges the web's own editors", async () => {
      vi.mocked(verifyRecaptcha).mockClear()
      const web = await createWeb({ slug: 'bristol' })
      const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
      signInAs({ id: user.id, email: user.email })

      for (let n = 1; n <= 11; n++) {
        expect((await propose(web.id, n)).status, `listing ${n}`).toBe(201)
      }
      expect(verifyRecaptcha).not.toHaveBeenCalled()
    })
  })
})
