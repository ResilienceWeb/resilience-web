import { revalidatePath } from 'next/cache'
import type { NextRequest } from 'next/server'
import { callerCanEditWeb, getCaller } from '@/lib/api-authorization'
import { findWebPaths, revalidatePaths } from '@/lib/revalidate-pages'
import { sanitizeRichText } from '@/lib/sanitize-rich-text'
import { Prisma } from '@prisma-client'
import type { Web } from '@prisma/browser'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { getSessionSafe } from '@auth'
import uploadImage from '@helpers/uploadImage'
import { stringToBoolean } from '@helpers/utils'
import { TEAM_MEMBER_SELECT } from '@db/webAccessRepository'

type Data = {
  web: Web
}

export async function GET(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  const slug = params.slug

  const searchParams = request.nextUrl.searchParams
  const withListingsParam = searchParams.get('withListings')
  const withAdminInfoParam = searchParams.get('withAdminInfo')
  const withListings = withListingsParam
    ? stringToBoolean(withListingsParam)
    : false
  const withAdminInfo = withAdminInfoParam
    ? stringToBoolean(withAdminInfoParam)
    : false

  const web = await prisma.web.findFirst({
    where: {
      slug,
      deletedAt: null,
    },
    include: {
      features: true,
      relations: { omit: { contactEmail: true } },
      location: true,
    },
  })

  if (!web) {
    return Response.json({ message: 'Web not found' }, { status: 404 })
  }

  const canEdit = await callerCanEditWeb(await getCaller(request), web.id)

  const team =
    withAdminInfo && canEdit
      ? {
          webAccess: await prisma.webAccess.findMany({
            where: { webId: web.id },
            include: { user: { select: TEAM_MEMBER_SELECT } },
          }),
        }
      : {}

  return Response.json({
    web: {
      ...web,
      // The public page shows it once the web is published.
      contactEmail: canEdit || web.published ? web.contactEmail : null,
      listings:
        withListings && canEdit
          ? await findListingsForTeam(web.id)
          : await prisma.listingPlacement.findMany({
              where: {
                webId: web.id,
                ...(canEdit
                  ? {}
                  : { listing: { inactive: false, pending: false } }),
              },
            }),
      ...team,
    },
  })
}

/** Placements flattened to listing-shaped objects, as admin pages expect. */
async function findListingsForTeam(webId: number) {
  const placements = await prisma.listingPlacement.findMany({
    where: { webId },
    include: {
      listing: { include: { location: true } },
      category: {
        select: { id: true, color: true, label: true, icon: true },
      },
      tags: { select: { id: true, label: true, icon: true } },
    },
  })

  return placements.map((p) => ({
    ...p.listing,
    slug: p.slug,
    featured: p.featured,
    category: p.category,
    tags: p.tags,
  }))
}

export async function PUT(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  const session = await getSessionSafe(request.headers)

  if (!session?.user) {
    return new Response('Unauthorized', {
      status: 403,
    })
  }

  const access = await prisma.webAccess.findFirst({
    where: {
      email: session.user.email,
      web: {
        slug: params.slug,
        deletedAt: null,
      },
    },
    select: { role: true },
  })
  const isWebOwner = access?.role === 'OWNER'

  if (!isWebOwner && session?.user.role !== 'admin') {
    return new Response('Unauthorized', {
      status: 403,
    })
  }

  try {
    const slug = params.slug
    const formData = await request.formData()
    // A field that wasn't sent comes back undefined, which leaves it unchanged
    const text = (field: string) => {
      const value = formData.get(field)
      return typeof value === 'string' ? value : undefined
    }
    const relatedWebIds = text('relatedWebIds')
    const published = text('published')
    const latitude = text('latitude')
    const longitude = text('longitude')
    const locationDescription = text('locationDescription')

    const locationData = {
      ...(latitude && longitude && locationDescription
        ? {
            upsert: {
              create: {
                latitude: parseFloat(latitude),
                longitude: parseFloat(longitude),
                description: locationDescription,
              },
              update: {
                latitude: parseFloat(latitude),
                longitude: parseFloat(longitude),
                description: locationDescription,
              },
            },
          }
        : {}),
    }

    const newData: Prisma.WebUpdateInput = {
      title: text('title'),
      published:
        published === undefined ? undefined : stringToBoolean(published),
      contactEmail: text('contactEmail'),
      description: sanitizeRichText(text('description')),
      relations:
        relatedWebIds === undefined
          ? undefined
          : {
              set: relatedWebIds
                .split(',')
                .filter(Boolean)
                .map((id) => ({ id: Number(id) })),
            },
      location: locationData,
    }

    const image = formData.get('image')
    let imageUrl: string | null = null
    if (image instanceof File) {
      const { image: oldImageKey } = await prisma.web.findFirstOrThrow({
        where: { slug, deletedAt: null },
      })
      imageUrl = await uploadImage(image, oldImageKey, {
        resize: false,
      })
      if (imageUrl) {
        newData.image = imageUrl
      }
    }

    const updatedWeb: Data['web'] = await prisma.web.update({
      where: {
        slug,
      },
      data: newData,
    })

    if (updatedWeb.published) {
      // Only set publishedAt on first publish, so re-publishing doesn't reset it
      await prisma.web.updateMany({
        where: {
          slug,
          publishedAt: null,
        },
        data: {
          publishedAt: new Date(),
        },
      })
    }

    revalidatePaths(await findWebPaths(params.slug))
    return Response.json({
      web: updatedWeb,
    })
  } catch (e) {
    console.error(`[RW] Unable to update web - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to update web - ${e}`, {
      status: 500,
    })
  }
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ slug: string }> },
) {
  const params = await props.params
  const session = await getSessionSafe(request.headers)

  if (session?.user.role !== 'admin') {
    return new Response('Unauthorized', {
      status: 403,
    })
  }

  try {
    const slug = params.slug
    const { feature, enabled, webId } = await request.json()

    const updatedWeb: Data['web'] = await prisma.web.update({
      where: {
        slug,
      },
      data: {
        features: {
          upsert: {
            where: {
              webId_feature: {
                webId,
                feature,
              },
            },
            update: {
              enabled,
            },
            create: {
              feature,
              enabled,
            },
          },
        },
      },
    })

    revalidatePath(`/${params.slug}`)

    return Response.json({
      web: updatedWeb,
    })
  } catch (e) {
    console.error(`[RW] Unable to update web - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to update web - ${e}`, {
      status: 500,
    })
  }
}
