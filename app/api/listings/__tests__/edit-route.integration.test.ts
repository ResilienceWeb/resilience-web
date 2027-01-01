import {
  createCategory,
  createListing,
  createListingEdit,
  createUser,
  createUserWithWebAccess,
  createTag,
  createWeb,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { DELETE, GET, POST } from '../[slug]/edit/route.ts'

describe('GET /api/listings/[slug]/edit', () => {
  const getEdits = () =>
    GET(
      request('/api/listings/food-hub/edit?web=bristol'),
      params({ slug: 'food-hub' }),
    )

  const setup = async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const proposer = await createUser()
    const edit = await createListingEdit(web.id, listing.id, proposer.id)
    return { web, proposer, edit }
  }

  it('tells anyone signed in that an edit is waiting, but not who suggested it', async () => {
    const { proposer, edit } = await setup()
    const visitor = await createUser()
    signInAs({ id: visitor.id, email: visitor.email })

    const body = await (await getEdits()).text()

    expect(JSON.parse(body).listingEdits[0].id).toBe(edit.id)
    expect(body).not.toContain(proposer.email)
  })

  it("gives the web's editors their name and email and nothing more", async () => {
    const { web, proposer } = await setup()
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const { listingEdits } = await (await getEdits()).json()

    expect(listingEdits[0].user).toEqual({
      name: proposer.name,
      email: proposer.email,
    })
  })
})

const rejectEdit = (slug: string, webSlug: string, editId: number) =>
  DELETE(
    request(`/api/listings/${slug}/edit?web=${webSlug}&edit=${editId}`, {
      method: 'DELETE',
    }),
    params({ slug }),
  )

describe('DELETE /api/listings/[slug]/edit', () => {
  const setup = async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const proposer = await createUser()
    const edit = await createListingEdit(web.id, listing.id, proposer.id)
    return { web, listing, proposer, edit }
  }

  it('rejects an anonymous caller and keeps the edit', async () => {
    const { edit } = await setup()

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(401)
    expect(await prisma.listingEdit.count()).toBe(1)
  })

  it('rejects a signed-in stranger and keeps the edit', async () => {
    const { edit } = await setup()
    const stranger = await createUser()
    signInAs({ id: stranger.id, email: stranger.email })

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(403)
    expect(await prisma.listingEdit.count()).toBe(1)
  })

  it('rejects an editor of a different web', async () => {
    const { edit } = await setup()
    const otherWeb = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(otherWeb.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(403)
    expect(await prisma.listingEdit.count()).toBe(1)
  })

  it('lets an editor of the web reject it', async () => {
    const { web, edit } = await setup()
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(200)
    expect(await prisma.listingEdit.count()).toBe(0)
  })

  it('removes the pending edit, not one accepted earlier', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const proposer = await createUser()
    const accepted = await createListingEdit(web.id, listing.id, proposer.id, {
      accepted: true,
    })
    const edit = await createListingEdit(web.id, listing.id, proposer.id)
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(200)
    const remaining = await prisma.listingEdit.findMany()
    expect(remaining.map((edit) => edit.id)).toEqual([accepted.id])
  })

  it('leaves other edits alone when the one reviewed is already gone', async () => {
    const { web, listing, proposer, edit } = await setup()
    const newer = await createListingEdit(web.id, listing.id, proposer.id)
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    expect((await rejectEdit('food-hub', 'bristol', newer.id)).status).toBe(200)
    expect((await rejectEdit('food-hub', 'bristol', newer.id)).status).toBe(404)

    const remaining = await prisma.listingEdit.findMany()
    expect(remaining.map(({ id }) => id)).toEqual([edit.id])
  })

  it('will not delete an accepted edit', async () => {
    const { web, edit } = await setup()
    await prisma.listingEdit.update({
      where: { id: edit.id },
      data: { accepted: true },
    })
    const { user } = await createUserWithWebAccess(web.id, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    expect((await rejectEdit('food-hub', 'bristol', edit.id)).status).toBe(404)
    expect(await prisma.listingEdit.count()).toBe(1)
  })

  it('lets a global admin reject it', async () => {
    const { edit } = await setup()
    const admin = await createUser({ role: 'admin' })
    signInAs({ id: admin.id, email: admin.email, role: 'admin' })

    const response = await rejectEdit('food-hub', 'bristol', edit.id)

    expect(response.status).toBe(200)
    expect(await prisma.listingEdit.count()).toBe(0)
  })
})

describe('POST /api/listings/[slug]/edit', () => {
  const propose = (
    slug: string,
    webSlug: string,
    fields: {
      listingId: number
      category: number
      tags: number[]
      description?: string
    },
  ) => {
    const form = new FormData()
    form.set('listingId', String(fields.listingId))
    form.set('title', 'Proposed title')
    form.set('slug', slug)
    form.set('description', fields.description ?? 'A food hub')
    form.set('email', '')
    form.set('website', '')
    form.set('category', String(fields.category))
    form.set('tags', JSON.stringify(fields.tags))
    form.set('noPhysicalLocation', 'true')
    return POST(
      request(`/api/listings/${slug}/edit?web=${webSlug}`, {
        method: 'POST',
        body: form,
      }),
      params({ slug }),
    )
  }

  it('lets two pending proposals in the same web both keep a tag they picked', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const category = await createCategory(web.id)
    const free = await createTag(web.id, { label: 'Free' })
    const foodHub = await createListing(web.id, { slug: 'food-hub' })
    const bikeKitchen = await createListing(web.id, { slug: 'bike-kitchen' })

    const first = await createUser()
    signInAs({ id: first.id, email: first.email })
    expect(
      (
        await propose('food-hub', 'bristol', {
          listingId: foodHub.id,
          category: category.id,
          tags: [free.id],
        })
      ).status,
    ).toBe(201)

    const second = await createUser()
    signInAs({ id: second.id, email: second.email })
    expect(
      (
        await propose('bike-kitchen', 'bristol', {
          listingId: bikeKitchen.id,
          category: category.id,
          tags: [free.id],
        })
      ).status,
    ).toBe(201)

    const edits = await prisma.listingEdit.findMany({
      include: { tags: true },
      orderBy: { id: 'asc' },
    })
    expect(edits.map((edit) => edit.tags.map((t) => t.label))).toEqual([
      ['Free'],
      ['Free'],
    ])
  })

  it('takes one suggestion at a time for a listing', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const category = await createCategory(web.id)
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const user = await createUser()
    signInAs({ id: user.id, email: user.email })
    const suggest = () =>
      propose('food-hub', 'bristol', {
        listingId: listing.id,
        category: category.id,
        tags: [],
      })

    expect((await suggest()).status).toBe(201)
    expect((await suggest()).status).toBe(409)

    await prisma.listingEdit.updateMany({ data: { accepted: true } })
    expect((await suggest()).status).toBe(201)
  })

  it("keeps the web's team out of the response", async () => {
    const web = await createWeb({ slug: 'bristol' })
    const category = await createCategory(web.id)
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const { user: owner } = await createUserWithWebAccess(web.id, WebRole.OWNER)
    const visitor = await createUser()
    signInAs({ id: visitor.id, email: visitor.email })

    const response = await propose('food-hub', 'bristol', {
      listingId: listing.id,
      category: category.id,
      tags: [],
    })

    expect(response.status).toBe(201)
    expect(await response.text()).not.toContain(owner.email)
  })

  it('turns away an edit with no description, as the form would', async () => {
    const web = await createWeb({ slug: 'bristol' })
    const category = await createCategory(web.id)
    const listing = await createListing(web.id, { slug: 'food-hub' })
    const user = await createUser()
    signInAs({ id: user.id, email: user.email })

    const response = await propose('food-hub', 'bristol', {
      listingId: listing.id,
      category: category.id,
      tags: [],
      description: '',
    })

    expect(response.status).toBe(400)
    expect((await response.json()).fields.description).toEqual([
      'Description is required',
    ])
    expect(await prisma.listingEdit.count()).toBe(0)
  })
})
