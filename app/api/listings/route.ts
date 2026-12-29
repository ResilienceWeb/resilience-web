import { revalidatePath } from 'next/cache'
import type { NextRequest } from 'next/server'
import {
  callerCanEditWeb,
  getCaller,
  requireWebEditor,
} from '@/lib/api-authorization'
import { parseListingForm } from '@/lib/listing-form/parse'
import { callerIp, rateLimit, tooManyRequests } from '@/lib/rate-limit'
import { verifyRecaptcha } from '@/lib/verify-recaptcha'
import { Prisma } from '@prisma-client'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { PROTOCOL, REMOTE_HOSTNAME } from '@helpers/config'
import { sendEmail } from '@helpers/email'
import { flattenListingPlacement } from '@helpers/flattenPlacement'
import { PLATFORM_TEAM_EMAIL } from '@helpers/listingReports'
import uploadImage from '@helpers/uploadImage'
import ListingCreatedEmail from '@components/emails/ListingCreatedEmail'
import ListingProposedAdminEmail from '@components/emails/ListingProposedAdminEmail'
import { findTagsUsableInWeb } from '@db/tagRepository'

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const web = searchParams.get('web')

  if (!web) {
    return Response.json({ error: 'web is required' }, { status: 400 })
  }

  try {
    const selectedWeb = await prisma.web.findFirst({
      where: { slug: web, deletedAt: null },
      select: { id: true },
    })
    if (!selectedWeb) {
      return Response.json({ listings: [] })
    }

    // Includes pending listings and the team's notes, which the public web page
    // leaves out.
    const denied = await requireWebEditor(request, selectedWeb.id)
    if (denied) return denied

    const placementWhere = { webId: selectedWeb.id }

    const listings = await prisma.listing.findMany({
      where: {
        placements: { some: placementWhere },
      },
      include: {
        location: {
          select: {
            latitude: true,
            longitude: true,
            description: true,
            noPhysicalLocation: true,
          },
        },
        placements: {
          where: { web: { deletedAt: null } },
          orderBy: { web: { title: 'asc' } },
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
        edits: {
          where: {
            accepted: false,
            web: { slug: web },
          },
          // Only the count is read, and the full rows carry every proposed
          // title, description and image.
          select: { id: true },
        },
      },
      orderBy: [{ id: 'asc' }],
    })

    // For each listing, pick the placement matching the current web context for flatten,
    // and surface a list of OTHER webs so the admin's delete confirmation can show
    // "stays in Cambridge, Durham" instead of pretending to delete the listing.
    const flattened = listings.map((l) => {
      const matching = l.placements.find((p) =>
        web ? p.web.slug === web : true,
      )
      const others = l.placements
        .filter((p) => p.id !== matching?.id)
        .map((p) => ({
          webId: p.webId,
          slug: p.slug,
          web: p.web,
        }))
      const flat = flattenListingPlacement({
        ...l,
        placements: matching ? [matching] : [],
      })
      return { ...flat, sharedWith: others }
    })
    return Response.json({ listings: flattened })
  } catch (e) {
    console.error(`[RW] Unable to fetch listings - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to fetch listings - ${e}`, {
      status: 500,
    })
  }
}

/**
 * Deliberately reachable without a session: this backs the propose-a-listing
 * form anonymous visitors use. The admin form posts here too with
 * `pending=false`, so every field that decides whether a listing goes live comes
 * from the caller's rights over `webId`, never from the body.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const { data: form, error } = parseListingForm(formData)
    if (error) return error
    const { webId, category, latitude, longitude, locationDescription } = form

    if (webId === undefined) {
      return Response.json({ error: 'webId is required' }, { status: 400 })
    }

    const web = await prisma.web.findFirst({
      where: { id: webId, deletedAt: null },
      select: { id: true },
    })
    if (!web) {
      return Response.json({ error: 'Web not found' }, { status: 404 })
    }

    const caller = await getCaller(request)
    const callerIsEditor = await callerCanEditWeb(caller, webId)

    // A proposal can store an image and emails the web's owners. Editors are
    // exempt: filling a web means adding many listings in one sitting.
    if (!callerIsEditor) {
      // By account where there is one, so people proposing listings together at
      // an event don't share their venue's allowance.
      const limit = await rateLimit(
        'listing-proposal',
        caller ? `user:${caller.id}` : callerIp(request),
        10,
        60 * 60,
      )
      if (!limit.ok) {
        return tooManyRequests(
          limit,
          'You have proposed several listings already. Please try again later.',
        )
      }

      if (!(await verifyRecaptcha(formData.get('recaptchaToken')))) {
        return Response.json(
          {
            error: `We couldn't verify this request automatically. Please email ${PLATFORM_TEAM_EMAIL} and we'll pick it up from there.`,
          },
          { status: 403 },
        )
      }
    }

    // Everyone else gets a proposal, whatever the form said.
    const isProposedListing = callerIsEditor ? (form.pending ?? false) : true

    // Whoever is signed in, never whoever the body names. Anonymous proposals
    // are allowed and simply have none.
    const proposerId = caller?.id

    // Categories and web tags are per-web, so only this web's (and the shared
    // tags) may be attached.
    const tagsToConnect = await findTagsUsableInWeb(form.tags, webId)

    const categoryInThisWeb = category
      ? await prisma.category.findFirst({
          where: { id: category, webId },
          select: { id: true },
        })
      : null

    // Relating writes to the *other* listing too, so it stays an editor action.
    const relationsToConnect = callerIsEditor
      ? form.relations.map((id) => ({ id }))
      : []

    const newData: Prisma.ListingCreateInput = {
      title: form.title,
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
      pending: isProposedListing,
      proposer: {
        ...(proposerId
          ? {
              connect: {
                id: proposerId,
              },
            }
          : {}),
      },
      seekingVolunteers: form.seekingVolunteers,
      location: {
        ...(latitude !== undefined &&
        longitude !== undefined &&
        locationDescription
          ? {
              create: {
                latitude,
                longitude,
                description: locationDescription,
              },
            }
          : {}),
      },
      relations: {
        connect: relationsToConnect,
      },
      relationOf: {
        connect: relationsToConnect,
      },
      placements: {
        create: {
          web: { connect: { id: webId } },
          slug: form.slug,
          ...(categoryInThisWeb
            ? { category: { connect: { id: categoryInThisWeb.id } } }
            : {}),
          featured: isProposedListing ? null : (form.featured ?? null),
          ...(tagsToConnect.length > 0 && { tags: { connect: tagsToConnect } }),
        },
      },
    }

    let imageUrl: string | null = null
    if (form.image instanceof File) {
      imageUrl = await uploadImage(form.image)
      if (imageUrl) {
        newData.image = imageUrl
      }
    }

    const listing = await prisma.listing.create({
      data: newData,
      include: {
        placements: { where: { webId }, include: { web: true } },
      },
    })

    const selectedWeb = await prisma.web.findFirst({
      where: {
        id: webId,
        deletedAt: null,
      },
      include: {
        webAccess: {
          include: {
            user: true,
          },
        },
      },
    })

    const placementSlug = listing.placements[0]?.slug ?? ''
    if (!isProposedListing && listing.email && selectedWeb?.contactEmail) {
      const listingUrl = `https://${selectedWeb.slug}.resilienceweb.org.uk/${placementSlug}`
      sendEmail({
        to: listing.email,
        subject: `A listing for ${listing.title} has been created on ${selectedWeb.title} Resilience Web`,
        email: ListingCreatedEmail({
          listingTitle: listing.title,
          webTitle: selectedWeb.title,
          listingUrl,
        }),
        replyTo: selectedWeb.contactEmail,
      })
    }

    if (isProposedListing && selectedWeb) {
      const proposer = proposerId
        ? await prisma.user.findUnique({
            where: {
              id: proposerId,
            },
          })
        : null

      const listingProposedEmailComponent = ListingProposedAdminEmail({
        proposedListingTitle: listing.title,
        proposerEmail: proposer?.email ?? 'unknown',
        webTitle: `${selectedWeb.title}`,
        url: `${PROTOCOL}://${REMOTE_HOSTNAME}/admin`,
      })

      const emails = selectedWeb.webAccess
        .filter(
          (access) => access.role === 'OWNER' && access.user?.emailVerified,
        )
        .map((access) => access.email)
      emails.forEach((email) => {
        sendEmail({
          to: email,
          subject: `New listing proposed for ${selectedWeb.title} Resilience Web: ${listing.title}`,
          email: listingProposedEmailComponent,
        })
      })
    }

    if (!isProposedListing && selectedWeb) {
      revalidatePath(`/${selectedWeb.slug}`)
      revalidatePath(`/${selectedWeb.slug}/${placementSlug}`)
    }

    return Response.json(
      {
        listing: flattenListingPlacement(listing),
      },
      {
        status: 201,
      },
    )
  } catch (e) {
    // The only unique constraint a brand-new listing can hit is (web, slug).
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      return Response.json(
        { error: 'A listing with this link already exists in this web.' },
        { status: 409 },
      )
    }
    console.error(`[RW] Unable to create listing - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to create listing - ${e}`, {
      status: 500,
    })
  }
}
