import type { NextRequest } from 'next/server'
import { requireWebEditor } from '@/lib/api-authorization'
import { parseListingForm } from '@/lib/listing-form/parse'
import { findListingPaths, revalidatePaths } from '@/lib/revalidate-pages'
import { Prisma } from '@prisma-client'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import deleteImage from '@helpers/deleteImage'
import { sendEmail } from '@helpers/email'
import { flattenListingPlacement } from '@helpers/flattenPlacement'
import uploadImage from '@helpers/uploadImage'
import { exclude } from '@helpers/utils'
import ListingCreatedEmail from '@components/emails/ListingCreatedEmail'
import ListingProposedAcceptedEmail from '@components/emails/ListingProposedAcceptedEmail'
import { findTagsUsableInWeb } from '@db/tagRepository'

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  try {
    const slug = params.slug
    const searchParams = request.nextUrl.searchParams
    const webSlug = searchParams.get('web')

    const placementWhere = {
      slug,
      web: {
        deletedAt: null,
        ...(webSlug ? { slug: webSlug } : {}),
      },
    }

    const listingRaw = await prisma.listing.findFirst({
      where: { placements: { some: placementWhere } },
      include: {
        socials: true,
        actions: true,
        proposer: { select: { email: true } },
        location: true,
        placements: {
          include: {
            web: { select: { id: true, slug: true, title: true } },
            category: {
              select: { id: true, color: true, label: true },
            },
            tags: { select: { id: true, label: true, icon: true } },
          },
        },
        relations: {
          include: {
            placements: {
              include: {
                category: {
                  select: { id: true, color: true, label: true },
                },
              },
            },
          },
        },
      },
    })

    // Pick the placement matching the current web context so flattenListingPlacement
    // hoists the right slug/category/tags onto the listing.
    const matchingPlacement = listingRaw?.placements.find(
      (p) => p.slug === slug && (!webSlug || p.web.slug === webSlug),
    )
    if (!listingRaw || !matchingPlacement) {
      return Response.json({ listing: null })
    }

    // Carries who proposed the listing, and answers for pending ones too.
    const denied = await requireWebEditor(request, matchingPlacement.webId)
    if (denied) return denied

    const otherPlacements = listingRaw.placements.filter(
      (p) => p.id !== matchingPlacement.id,
    )

    const flattened = flattenListingPlacement({
      ...listingRaw,
      placements: [matchingPlacement],
    })

    const listingWithoutRedundantFields = exclude(
      {
        ...flattened,
        // For the admin form: which other webs this listing also lives in
        // (used to show the "shared with N webs" banner).
        sharedWith: otherPlacements.map((p) => ({
          webId: p.webId,
          slug: p.slug,
          web: p.web,
        })),
      },
      ['createdAt', 'updatedAt', 'notes'],
    )

    return Response.json({
      listing: listingWithoutRedundantFields,
    })
  } catch (e) {
    console.error(`[RW] Unable to fetch listing - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to fetch listing - ${e}`, {
      status: 500,
    })
  }
}

/**
 * `prisma.listing.update` is keyed on the listing alone, so the placement has to
 * be established before the caller can be checked against anything.
 */
async function resolvePlacementWebId(
  listingId: number,
  requestedWebId: number | undefined,
) {
  const existing = await prisma.listing.findUnique({
    where: { id: listingId },
    select: { placements: { select: { webId: true } } },
  })

  if (!existing) {
    return { error: new Response('Listing not found', { status: 404 }) }
  }

  if (requestedWebId === undefined) {
    const [placement, ...others] = existing.placements
    if (!placement || others.length > 0) {
      return {
        error: new Response(
          'Listing exists in multiple webs; webId is required to disambiguate',
          { status: 400 },
        ),
      }
    }
    return { webId: placement.webId }
  }

  if (existing.placements.every((p) => p.webId !== requestedWebId)) {
    return {
      error: new Response('Listing not found in this web', { status: 404 }),
    }
  }

  return { webId: requestedWebId }
}

export async function PUT(request: NextRequest) {
  try {
    const formData = await request.formData()
    const { data: form, error: invalid } = parseListingForm(formData)
    if (invalid) return invalid
    const { latitude, longitude, locationDescription, noPhysicalLocation } =
      form
    const listingId = form.id
    if (listingId === undefined) {
      return Response.json({ error: 'id is required' }, { status: 400 })
    }

    const { webId: placementWebId, error } = await resolvePlacementWebId(
      listingId,
      form.webId,
    )
    if (error) return error

    const denied = await requireWebEditor(request, placementWebId)
    if (denied) return denied

    const tagsToConnect = await findTagsUsableInWeb(form.tags, placementWebId)
    const tagsToDisconnect = form.removedTags.map((id) => ({ id }))
    const relationsToConnect = form.relations.map((id) => ({ id }))
    const relationsToDisconnect = form.removedRelations.map((id) => ({ id }))

    const hasLocationData =
      latitude !== undefined && longitude !== undefined && locationDescription
    let locationData: Prisma.ListingLocationUpdateOneWithoutListingNestedInput =
      {}
    if (hasLocationData) {
      locationData = {
        upsert: {
          create: {
            latitude,
            longitude,
            description: locationDescription,
            noPhysicalLocation,
          },
          update: {
            latitude,
            longitude,
            description: locationDescription,
            noPhysicalLocation,
          },
        },
      }
    } else if (noPhysicalLocation) {
      locationData = {
        upsert: {
          create: {
            latitude: null,
            longitude: null,
            description: null,
            noPhysicalLocation: true,
          },
          update: {
            latitude: null,
            longitude: null,
            description: null,
            noPhysicalLocation: true,
          },
        },
      }
    } else if (form.removeLocation) {
      locationData = { disconnect: true }
    }

    const newData: Prisma.ListingUpdateInput = {
      title: form.title,
      website: form.website,
      description: form.description,
      email: form.email,
      seekingVolunteers: form.seekingVolunteers,
      inactive: form.inactive,
      location: locationData,
      socials: {
        deleteMany: {}, // Remove all existing social media entries
        create: form.socials.map((social) => ({
          platform: social.platform,
          url: social.url,
        })),
      },
      actions: {
        deleteMany: {}, // Remove all existing action buttons
        create: form.actions.map((action) => ({
          type: action.type,
          url: action.url,
        })),
      },
      relations: {
        connect: relationsToConnect,
        disconnect: relationsToDisconnect,
      },
      relationOf: {
        connect: relationsToConnect,
        disconnect: relationsToDisconnect,
      },
    }

    const { image } = form
    let imageUrl: string | null = null
    if (image instanceof File) {
      // User is uploading a new image
      const { image: oldImageKey } = await prisma.listing.findUniqueOrThrow({
        where: { id: listingId },
        select: {
          image: true,
        },
      })

      imageUrl = await uploadImage(image, oldImageKey)
      if (imageUrl) {
        newData.image = imageUrl
      }
    } else if (image === null) {
      // User explicitly removed the image
      const { image: oldImageKey } = await prisma.listing.findUniqueOrThrow({
        where: { id: listingId },
        select: {
          image: true,
        },
      })

      if (oldImageKey) {
        await deleteImage(oldImageKey)
      }
      newData.image = null
    }

    const placementUpdate: Prisma.ListingPlacementUpdateInput = {
      slug: form.slug,
      featured: form.featured ?? null,
      category: form.category
        ? { connect: { id: form.category } }
        : { disconnect: true },
      tags: {
        connect: tagsToConnect,
        disconnect: tagsToDisconnect,
      },
    }

    const pathsBefore = await findListingPaths({ id: listingId })

    const [approval, listing] = await prisma.$transaction([
      // Saving a proposed listing approves it. Counting the change here, rather
      // than trusting the form, means the emails below go out exactly once.
      prisma.listing.updateMany({
        where: { id: listingId, pending: true },
        data: { pending: false },
      }),
      prisma.listing.update({
        where: { id: listingId },
        data: newData,
        include: {
          socials: true,
          actions: true,
          proposer: true,
          location: {
            select: {
              latitude: true,
              longitude: true,
              description: true,
            },
          },
          placements: {
            where: { webId: placementWebId },
            include: {
              web: true,
              category: { select: { id: true, color: true, label: true } },
              tags: { select: { id: true, label: true, icon: true } },
            },
          },
          relations: {
            include: {
              placements: {
                include: {
                  category: {
                    select: { id: true, color: true, label: true },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.listingPlacement.update({
        where: {
          listingPlacementPair: {
            listingId,
            webId: placementWebId,
          },
        },
        data: placementUpdate,
      }),
    ])

    const refreshed = await prisma.listing.findUniqueOrThrow({
      where: { id: listingId },
      include: {
        socials: true,
        actions: true,
        proposer: { select: { email: true } },
        location: {
          select: { latitude: true, longitude: true, description: true },
        },
        placements: {
          where: { webId: placementWebId },
          include: {
            web: true,
            category: { select: { id: true, color: true, label: true } },
            tags: { select: { id: true, label: true, icon: true } },
          },
        },
        relations: {
          include: {
            placements: {
              include: {
                category: {
                  select: { id: true, color: true, label: true },
                },
              },
            },
          },
        },
      },
    })

    const flattened = flattenListingPlacement(refreshed)
    const placement = refreshed.placements[0]

    if (approval.count > 0 && placement?.web) {
      try {
        if (listing.proposer?.email) {
          await sendEmail({
            to: listing.proposer.email,
            subject: `Your proposed listing ${listing.title} has been accepted`,
            email: ListingProposedAcceptedEmail({
              webTitle: placement.web.title,
              listingTitle: listing.title,
              listingSlug: placement.slug,
              webSlug: placement.web.slug,
            }),
          })
        }

        if (listing.email && placement.web.contactEmail) {
          const listingUrl = `https://${placement.web.slug}.resilienceweb.org.uk/${placement.slug}`
          await sendEmail({
            to: listing.email,
            subject: `A listing for ${listing.title} has been created on ${placement.web.title} Resilience Web`,
            email: ListingCreatedEmail({
              listingTitle: listing.title,
              webTitle: placement.web.title,
              listingUrl,
            }),
            replyTo: placement.web.contactEmail,
          })
        }
      } catch (error) {
        // The listing is already live, so this must not read as a failed save
        Sentry.captureException(error, {
          extra: { context: 'Telling people a proposed listing was approved' },
        })
      }
    }

    revalidatePaths([
      ...pathsBefore,
      ...(await findListingPaths({ id: listingId })),
    ])

    return Response.json({ listing: flattened })
  } catch (e) {
    console.error(`[RW] Unable to update listing - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to update listing - ${e}`, {
      status: 500,
    })
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  try {
    const slug = params.slug
    const { webId } = await request.json()

    if (!Number.isInteger(webId)) {
      return Response.json({ error: 'webId is required' }, { status: 400 })
    }

    const denied = await requireWebEditor(request, webId)
    if (denied) return denied

    const placement = await prisma.listingPlacement.findUnique({
      where: { webSlug: { webId, slug } },
      include: {
        listing: { include: { placements: { select: { id: true } } } },
      },
    })

    if (!placement) {
      return new Response('Listing not found in this web', { status: 404 })
    }

    const paths = await findListingPaths({ id: placement.listingId })

    const isOnlyPlacement = placement.listing.placements.length === 1
    const { placements: _omit, ...listingFields } = placement.listing

    if (isOnlyPlacement) {
      // Last web: remove the listing entirely (cascade clears the placement).
      // Edits don't cascade at the database level, so they go first.
      const edits = await prisma.listingEdit.findMany({
        where: { listingId: placement.listingId },
        select: { image: true },
      })
      const [, deleted] = await prisma.$transaction([
        prisma.listingEdit.deleteMany({
          where: { listingId: placement.listingId },
        }),
        prisma.listing.delete({ where: { id: placement.listingId } }),
      ])

      for (const { image } of edits) {
        if (image) await deleteImage(image)
      }

      if (deleted.locationId) {
        await prisma.listingLocation.delete({
          where: { id: deleted.locationId },
        })
      }

      if (deleted.image) {
        await deleteImage(deleted.image)
      }
    } else {
      // Other webs still hold this listing — just detach this placement.
      await prisma.listingPlacement.delete({ where: { id: placement.id } })
    }

    revalidatePaths(paths)

    return Response.json({ listing: listingFields })
  } catch (e) {
    console.error(`[RW] Unable to delete listing - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to delete listing - ${e}`, {
      status: 500,
    })
  }
}
