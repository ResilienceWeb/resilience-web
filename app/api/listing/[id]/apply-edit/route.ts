import type { NextRequest } from 'next/server'
import { findListingPaths, revalidatePaths } from '@/lib/revalidate-pages'
import { sanitizeRichText } from '@/lib/sanitize-rich-text'
import type { Prisma } from '@prisma-client'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { getSessionSafe } from '@auth'
import deleteImage from '@helpers/deleteImage'
import { sendEmail } from '@helpers/email'
import ListingEditAcceptedEmail from '@components/emails/ListingEditAcceptedEmail'
import { claimListingEdit } from '@db/listingEditRepository'
import { canUserEditWeb } from '@db/webAccessRepository'

export async function POST(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params
  try {
    const session = await getSessionSafe(request.headers)
    if (!session?.user) {
      return new Response('Not authorized', { status: 401 })
    }

    const listingId = Number(params.id)
    const { listingEditId } = await request.json()

    const listingEdit = await prisma.listingEdit.findUnique({
      where: {
        id: listingEditId,
      },
      include: {
        user: true,
        socials: true,
        actions: true,
        tags: true,
        category: true,
        location: true,
        web: true,
        listing: true,
      },
    })

    // The permission check below covers the edit's web, so the listing written
    // to has to be the one the edit was proposed for.
    if (!listingEdit || listingEdit.listingId !== listingId) {
      return new Response('Listing edit not found', { status: 404 })
    }

    // Approving an edit publishes someone else's content to a web, so the
    // caller has to be able to edit *that* web — a session alone is not enough.
    const isAllowed =
      session.user.role === 'admin' ||
      (await canUserEditWeb(session.user.email, listingEdit.webId))

    if (!isAllowed) {
      return new Response('Unauthorized', { status: 403 })
    }

    const placement = await prisma.listingPlacement.findUnique({
      where: {
        listingPlacementPair: {
          listingId: listingEdit.listingId,
          webId: listingEdit.webId,
        },
      },
      include: { web: true },
    })

    if (!placement) {
      return new Response('Placement for this edit no longer exists', {
        status: 404,
      })
    }

    const currentListing = await prisma.listing.findUniqueOrThrow({
      where: {
        id: listingId,
      },
      include: {
        location: true,
      },
    })

    const newData: Prisma.ListingUpdateInput = {
      title: listingEdit.title ?? undefined,
      description: sanitizeRichText(listingEdit.description),
      website: listingEdit.website,
      email: listingEdit.email,
      socials: {
        deleteMany: {},
        create: listingEdit.socials.map((social) => ({
          platform: social.platform,
          url: social.url,
        })),
      },
      actions: {
        deleteMany: {},
        create: listingEdit.actions.map((action) => ({
          type: action.type,
          url: action.url,
        })),
      },
    }

    if (listingEdit.image && listingEdit.image !== currentListing.image) {
      newData.image = listingEdit.image
    }

    const updatedListing = await prisma.$transaction(async (tx) => {
      if (!(await claimListingEdit(tx, listingEdit.id))) return null

      // Handle location data if present in the edit
      if (listingEdit.location) {
        if (currentListing.locationId) {
          // Update existing location
          await tx.listingLocation.update({
            where: {
              id: currentListing.locationId,
            },
            data: {
              latitude: listingEdit.location.latitude,
              longitude: listingEdit.location.longitude,
              description: listingEdit.location.description,
              noPhysicalLocation: listingEdit.location.noPhysicalLocation,
            },
          })
        } else {
          // Create new location and connect it to the listing
          const newLocation = await tx.listingLocation.create({
            data: {
              latitude: listingEdit.location.latitude,
              longitude: listingEdit.location.longitude,
              description: listingEdit.location.description,
              noPhysicalLocation: listingEdit.location.noPhysicalLocation,
            },
          })
          newData.location = {
            connect: {
              id: newLocation.id,
            },
          }
        }
      }

      await tx.listingPlacement.update({
        where: { id: placement.id },
        data: {
          ...(listingEdit.categoryId
            ? { category: { connect: { id: listingEdit.categoryId } } }
            : {}),
          // Only overwrite tags when the edit actually carried some, so that
          // approving legacy edits (created before tag support) doesn't wipe
          // the placement's existing tags.
          ...(listingEdit.tags.length > 0
            ? { tags: { set: listingEdit.tags.map((t) => ({ id: t.id })) } }
            : {}),
        },
      })
      return tx.listing.update({ where: { id: listingId }, data: newData })
    })

    if (!updatedListing) {
      return Response.json(
        { error: 'This edit has already been accepted or rejected.' },
        { status: 409 },
      )
    }

    revalidatePaths(await findListingPaths({ id: updatedListing.id }))

    // The edit is applied by now, so neither of these may read as a failure
    try {
      if (newData.image && currentListing.image) {
        await deleteImage(currentListing.image)
      }
      if (listingEdit.user?.email) {
        await sendEmail({
          to: listingEdit.user.email,
          subject: `Your edit to ${listingEdit.title || updatedListing.title} has been accepted`,
          email: ListingEditAcceptedEmail({
            webTitle: placement.web.title,
            listingTitle: listingEdit.title || updatedListing.title,
            listingSlug: placement.slug,
            webSlug: placement.web.slug,
          }),
        })
      }
    } catch (error) {
      Sentry.captureException(error, {
        extra: { context: 'Following up on an accepted listing edit' },
      })
    }

    return Response.json({
      listing: updatedListing,
    })
  } catch (e) {
    console.error(`[RW] Unable to apply listing edit - ${e}`)
    Sentry.captureException(e)
    return Response.json(
      {
        error: "The listing hasn't changed. Please try again in a moment.",
      },
      { status: 500 },
    )
  }
}
