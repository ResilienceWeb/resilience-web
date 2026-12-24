import {
  createListing,
  createUserWithWebAccess,
  createWeb,
  grantWebAccess,
} from '@/test/factories'
import { params, request } from '@/test/http'
import { signInAs } from '@/test/session'
import { WebRole } from '@prisma-client'
import { describe, expect, it } from 'vitest'
import prisma from '@prisma-rw'
import { FEATURES } from '@helpers/features'
import { DELETE, POST } from '../route'

const enableSharing = (webId: number) =>
  prisma.webFeature.create({
    data: { webId, feature: FEATURES.shareListings, enabled: true },
  })

const grantSharingCapability = (userId: string) =>
  prisma.userCapability.create({
    data: { userId, capability: 'share-listings' },
  })

const share = (listingId: number, webId: number, slug = 'shared-listing') =>
  POST(
    request(`/api/listing/${listingId}/share`, {
      method: 'POST',
      body: { webId, slug },
    }),
    params({ id: String(listingId) }),
  )

const unshare = (listingId: number, webId: number) =>
  DELETE(
    request(`/api/listing/${listingId}/share?webId=${webId}`, {
      method: 'DELETE',
    }),
    params({ id: String(listingId) }),
  )

async function bristolEditorWithListing() {
  const bristol = await createWeb({ slug: 'bristol' })
  const cambridge = await createWeb({ slug: 'cambridge' })
  const listing = await createListing(bristol.id)
  const { user } = await createUserWithWebAccess(bristol.id, WebRole.EDITOR)
  signInAs({ id: user.id, email: user.email })
  return { bristol, cambridge, listing, user }
}

describe('POST /api/listing/[id]/share', () => {
  it('refuses an editor when neither they nor their web can share', async () => {
    const { cambridge, listing } = await bristolEditorWithListing()

    const response = await share(listing.id, cambridge.id)

    expect(response.status).toBe(403)
  })

  it('lets an editor share when their web has sharing switched on', async () => {
    const { bristol, cambridge, listing } = await bristolEditorWithListing()
    await enableSharing(bristol.id)

    const response = await share(listing.id, cambridge.id)

    expect(response.status).toBe(200)
  })

  it('lets an editor with the capability share although their web has sharing off', async () => {
    const { cambridge, listing, user } = await bristolEditorWithListing()
    await grantSharingCapability(user.id)

    const response = await share(listing.id, cambridge.id, 'food-hub')

    expect(response.status).toBe(200)
    const placement = await prisma.listingPlacement.findUnique({
      where: {
        listingPlacementPair: { listingId: listing.id, webId: cambridge.id },
      },
    })
    expect(placement?.slug).toBe('food-hub')
  })

  it("lets them share into a web they don't edit", async () => {
    const { listing, user } = await bristolEditorWithListing()
    await grantSharingCapability(user.id)
    const leeds = await createWeb({ slug: 'leeds' })

    const response = await share(listing.id, leeds.id)

    expect(response.status).toBe(200)
  })

  it("doesn't let the capability reach listings in webs they don't edit", async () => {
    const { cambridge, user } = await bristolEditorWithListing()
    await grantSharingCapability(user.id)
    const leeds = await createWeb({ slug: 'leeds' })
    const leedsListing = await createListing(leeds.id)

    const response = await share(leedsListing.id, cambridge.id)

    expect(response.status).toBe(403)
  })

  it('ignores a web the person edits once it has been deleted', async () => {
    const { bristol, cambridge, listing, user } =
      await bristolEditorWithListing()
    await grantSharingCapability(user.id)
    await prisma.web.update({
      where: { id: bristol.id },
      data: { deletedAt: new Date() },
    })

    const response = await share(listing.id, cambridge.id)

    expect(response.status).toBe(403)
  })
})

describe('DELETE /api/listing/[id]/share', () => {
  it('lets someone with the capability take a listing back out of a web', async () => {
    const { cambridge, listing, user } = await bristolEditorWithListing()
    await grantSharingCapability(user.id)
    await share(listing.id, cambridge.id)

    const response = await unshare(listing.id, cambridge.id)

    expect(response.status).toBe(200)
    expect(
      await prisma.listingPlacement.count({ where: { listingId: listing.id } }),
    ).toBe(1)
  })

  it('refuses an editor without the capability whose web has sharing off', async () => {
    const { bristol, cambridge, listing, user } =
      await bristolEditorWithListing()
    await prisma.listingPlacement.create({
      data: { listingId: listing.id, webId: cambridge.id, slug: 'shared' },
    })
    await grantWebAccess(user.email, cambridge.id)

    const response = await unshare(listing.id, bristol.id)

    expect(response.status).toBe(403)
  })
})
