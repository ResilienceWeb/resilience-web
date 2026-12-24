import type { NextRequest } from 'next/server'
import { callerCanEditWeb, requireWebEditor } from '@/lib/api-authorization'
import { parseListingForm } from '@/lib/listing-form/parse'
import { Prisma } from '@prisma-client'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { getSessionSafe } from '@auth'
import deleteImage from '@helpers/deleteImage'
import { sendMultipleEmails } from '@helpers/email'
import uploadImage from '@helpers/uploadImage'
import ListingEditProposedAdminEmail from '@components/emails/ListingEditProposedAdminEmail'
import { getListingEdits } from '@db/listingEditRepository'
import { findTagsUsableInWeb } from '@db/tagRepository'

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  try {
    const session = await getSessionSafe(request.headers)
    if (!session?.user) {
      return new Response('Not authorized', { status: 401 })
    }

    const slug = params.slug
    const searchParams = request.nextUrl.searchParams
    const webSlug = searchParams.get('web')

    const listingEdits = await getListingEdits(slug, webSlug ?? undefined)

    // Anyone signed in can ask whether an edit is waiting, but only the web's
    // team may see what it says and who suggested it.
    const [firstEdit] = listingEdits
    const canSeeEdits =
      firstEdit !== undefined &&
      (await callerCanEditWeb(session.user, firstEdit.webId))

    return Response.json({
      listingEdits: canSeeEdits
        ? listingEdits
        : listingEdits.map(({ id }) => ({ id })),
    })
  } catch (e) {
    console.error(`[RW] Unable to get listing edits - ${e}`)
    Sentry.captureException(e)
    return new Response(
      "We couldn't load the edits for this listing right now. Please try again in a moment.",
      {
        status: 500,
      },
    )
  }
}

/**
 * Deliberately open to any signed-in visitor: proposing an edit publishes
 * nothing. It lands in `ListingEdit` and reaches the listing only once an editor
 * approves it, which is where the web-scoped check lives.
 */
export async function POST(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  try {
    const session = await getSessionSafe(request.headers)
    if (!session?.user) {
      return new Response('Not authorized', { status: 401 })
    }

    const placementSlug = params.slug
    const searchParams = request.nextUrl.searchParams
    const webSlug = searchParams.get('web')

    if (!webSlug) {
      return new Response('Missing required query parameter: web', {
        status: 400,
      })
    }

    const formData = await request.formData()
    const { data: form, error } = parseListingForm(formData)
    if (error) return error
    const {
      listingId,
      category,
      latitude,
      longitude,
      locationDescription,
      noPhysicalLocation,
    } = form
    if (listingId === undefined) {
      return Response.json({ error: 'listingId is required' }, { status: 400 })
    }

    const placement = await prisma.listingPlacement.findFirst({
      where: {
        slug: placementSlug,
        listingId,
        web: { slug: webSlug, deletedAt: null },
      },
      include: { web: true },
    })

    if (!placement) {
      return new Response('Listing not found in this web', { status: 404 })
    }

    let locationData
    if (noPhysicalLocation) {
      locationData = {
        create: {
          noPhysicalLocation: true,
        },
      }
    } else {
      locationData = {
        ...(latitude !== undefined &&
        longitude !== undefined &&
        locationDescription
          ? {
              create: {
                latitude,
                longitude,
                description: locationDescription,
                noPhysicalLocation: false,
              },
            }
          : {}),
      }
    }

    const listingEditData: Prisma.ListingEditCreateInput = {
      title: form.title,
      slug: placement.slug,
      listing: {
        connect: {
          id: listingId,
        },
      },
      web: {
        connect: { id: placement.webId },
      },
      user: {
        connect: {
          id: session.user.id,
        },
      },
      ...(category && { category: { connect: { id: category } } }),
      description: form.description,
      email: form.email,
      website: form.website,
      socials: {
        create: form.socials.map((social) => ({
          platform: social.platform,
          url: social.url,
        })),
      },
      actions: {
        create: form.actions.map((action) => ({
          type: action.type,
          url: action.url,
        })),
      },
      tags: {
        connect: await findTagsUsableInWeb(form.tags, placement.webId),
      },
      location: locationData,
    }

    let imageUrl: string | null = null
    if (form.image instanceof File) {
      imageUrl = await uploadImage(form.image)
      if (imageUrl) {
        listingEditData.image = imageUrl
      }
    }

    const listingEdit = await prisma.listingEdit.create({
      data: listingEditData,
      include: {
        listing: { select: { id: true, title: true } },
        web: {
          include: {
            webAccess: { include: { user: true } },
          },
        },
      },
    })

    // `web` carries the team's user records, so it stays out of the response.
    const { web, ...createdEdit } = listingEdit

    const ownerAndEditorEmails = web.webAccess
      .filter((access) => access.user?.emailVerified)
      .map((access) => access.email)

    await sendMultipleEmails({
      toEmails: ownerAndEditorEmails,
      subject: `New listing edit proposed for ${web.title} Resilience Web`,
      email: ListingEditProposedAdminEmail({
        webTitle: web.title,
        listingTitle: listingEdit.title || listingEdit.listing.title,
      }),
    })

    return Response.json(
      {
        listingEdit: createdEdit,
      },
      {
        status: 201,
      },
    )
  } catch (e) {
    console.error(
      `[RW] Unable to create listing edit - ${JSON.stringify(e, ['message', 'arguments', 'type', 'name'])}`,
    )
    Sentry.captureException(e)
    return new Response(
      "We couldn't save your proposed edit right now. Please try again in a moment.",
      {
        status: 500,
      },
    )
  }
}

/** Rejecting an edit is the mirror of approving it, so it takes the same rights. */
export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  try {
    const session = await getSessionSafe(request.headers)
    if (!session) {
      return new Response('Not authorized', { status: 401 })
    }

    const slug = params.slug
    const searchParams = request.nextUrl.searchParams
    const webSlug = searchParams.get('web')

    const placement = await prisma.listingPlacement.findFirst({
      where: {
        slug,
        ...(webSlug ? { web: { slug: webSlug } } : {}),
      },
      select: { listingId: true, webId: true },
    })

    if (!placement) {
      return new Response('Listing not found', { status: 404 })
    }

    const denied = await requireWebEditor(request, placement.webId)
    if (denied) return denied

    // Accepted edits are kept as history, so a listing can have several.
    const listingEdit = await prisma.listingEdit.findFirst({
      where: {
        accepted: false,
        listingId: placement.listingId,
        webId: placement.webId,
      },
    })

    if (!listingEdit) {
      return new Response('Listing edit not found', { status: 404 })
    }

    // Delete the listing edit
    await prisma.listingEdit.delete({
      where: {
        id: listingEdit.id,
      },
    })

    if (listingEdit.image) {
      await deleteImage(listingEdit.image)
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  } catch (error) {
    console.error('[RW] Error deleting listing edit:', error)
    Sentry.captureException(error)
    return Response.json(
      {
        error:
          "We couldn't reject this edit right now. Please try again in a moment.",
      },
      { status: 500 },
    )
  }
}
