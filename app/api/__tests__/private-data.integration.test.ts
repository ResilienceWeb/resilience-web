import getListing from '@/app/[subdomain]/[slug]/getListing'
import {
  createCategory,
  createListing,
  createListingEdit,
  createUser,
  createUserWithWebAccess,
  createWeb,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { beforeEach, describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { GET as getEdits } from '../listings/[slug]/edit/route.ts'
import { GET as getListingBySlug } from '../listings/[slug]/route.ts'
import { GET as getListings } from '../listings/route.ts'
import { GET as getWeb } from '../webs/[slug]/route.ts'
import { GET as getWebs } from '../webs/route.ts'

const NOTES = 'Internal note'
const PENDING_EMAIL = 'pending@example.com'
const WEB_EMAIL = 'team@example.com'
const EDIT_EMAIL = 'suggested@example.com'

const reads = {
  listings: () => getListings(request('/api/listings?web=bristol')),
  listing: () =>
    getListingBySlug(
      request('/api/listings/proposed?web=bristol'),
      params({ slug: 'proposed' }),
    ),
  web: () =>
    getWeb(
      request('/api/webs/bristol?withListings=true&withAdminInfo=true'),
      params({ slug: 'bristol' }),
    ),
  webs: () => getWebs(request('/api/webs')),
  edits: () =>
    getEdits(
      request('/api/listings/food-hub/edit?web=bristol'),
      params({ slug: 'food-hub' }),
    ),
}

describe('what only a web’s team can read', () => {
  let webId: number
  let proposerId: string

  beforeEach(async () => {
    webId = (await createWeb({ slug: 'bristol', published: false })).id
    await prisma.web.update({
      where: { id: webId },
      data: { contactEmail: WEB_EMAIL },
    })
    const categoryId = (await createCategory(webId)).id
    proposerId = (await createUser()).id

    const live = await createListing(webId, { slug: 'food-hub', categoryId })
    await prisma.listing.update({
      where: { id: live.id },
      data: { notes: NOTES, proposerId },
    })
    const proposed = await createListing(webId, {
      slug: 'proposed',
      categoryId,
    })
    await prisma.listing.update({
      where: { id: proposed.id },
      data: { pending: true, email: PENDING_EMAIL, notes: NOTES, proposerId },
    })
    const edit = await createListingEdit(webId, live.id, proposerId)
    await prisma.listingEdit.update({
      where: { id: edit.id },
      data: { email: EDIT_EMAIL },
    })
  })

  const expectNothingPrivate = async () => {
    for (const read of Object.values(reads)) {
      const body = await (await read()).text()
      for (const secret of [
        NOTES,
        PENDING_EMAIL,
        WEB_EMAIL,
        EDIT_EMAIL,
        proposerId,
        '"proposed"',
      ]) {
        expect(body).not.toContain(secret)
      }
    }
  }

  it('is kept from visitors', async () => {
    await expectNothingPrivate()
    expect((await reads.listings()).status).toBe(403)
    expect((await reads.listing()).status).toBe(403)
  })

  it('is kept from the team of another web', async () => {
    const { id } = await createWeb({ slug: 'cambridge' })
    const { user } = await createUserWithWebAccess(id, WebRole.OWNER)
    signInAs({ id: user.id, email: user.email })

    await expectNothingPrivate()
  })

  it('is there for the web’s editors', async () => {
    const { user } = await createUserWithWebAccess(webId, WebRole.EDITOR)
    signInAs({ id: user.id, email: user.email })

    const { listings } = await (await reads.listings()).json()
    expect(listings).toHaveLength(2)
    expect((await (await reads.listing()).json()).listing.email).toBe(
      PENDING_EMAIL,
    )
    const { web } = await (await reads.web()).json()
    expect(web.contactEmail).toBe(WEB_EMAIL)
    expect(web.listings).toHaveLength(2)
    expect((await (await reads.edits()).json()).listingEdits[0].email).toBe(
      EDIT_EMAIL,
    )
  })

  it('still gives visitors a published web’s contact email', async () => {
    await prisma.web.update({ where: { id: webId }, data: { published: true } })

    const { web } = await (await reads.web()).json()

    expect(web.contactEmail).toBe(WEB_EMAIL)
  })

  it('does not reach a related web’s contact email through its neighbour', async () => {
    const { id } = await createWeb({ slug: 'cambridge' })
    await prisma.web.update({
      where: { id },
      data: { relations: { connect: { id: webId } } },
    })

    const response = await getWeb(
      request('/api/webs/cambridge'),
      params({ slug: 'cambridge' }),
    )

    const { web } = await response.json()
    expect(web.relations).toHaveLength(1)
    expect(JSON.stringify(web)).not.toContain(WEB_EMAIL)
  })

  it('is left out of the public listing page', async () => {
    const listing = await getListing({
      webSlug: 'bristol',
      listingSlug: 'food-hub',
    })

    expect(listing).not.toBeNull()
    expect(JSON.stringify(listing)).not.toContain(NOTES)
    expect(JSON.stringify(listing)).not.toContain(proposerId)
    expect(
      await getListing({ webSlug: 'bristol', listingSlug: 'proposed' }),
    ).toBeNull()
  })
})
