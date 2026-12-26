import type { NextRequest } from 'next/server'
import { requireWebEditor } from '@/lib/api-authorization'
import { findListingPaths, revalidatePaths } from '@/lib/revalidate-pages'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { isCategoryColor } from '@helpers/colors'

async function findCategoryWebId(categoryId: number) {
  if (!Number.isInteger(categoryId)) {
    return null
  }
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    select: { webId: true },
  })
  return category?.webId ?? null
}

export async function PATCH(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params
  const categoryId = Number(params.id)
  const body = await request.json()

  const webId = await findCategoryWebId(categoryId)
  if (webId === null) {
    return Response.json({ error: 'Category not found' }, { status: 404 })
  }

  const denied = await requireWebEditor(request, webId)
  if (denied) return denied

  if (body.color !== undefined && !isCategoryColor(body.color)) {
    return Response.json({ error: 'Invalid color' }, { status: 400 })
  }

  try {
    const category = await prisma.category.update({
      where: {
        id: categoryId,
      },
      data: {
        ...(body.label !== undefined ? { label: body.label } : {}),
        ...(body.color !== undefined ? { color: body.color } : {}),
        ...(body.icon !== undefined ? { icon: body.icon } : {}),
      },
      include: {
        web: {
          select: {
            slug: true,
          },
        },
      },
    })

    revalidatePaths([
      ...(category.web ? [`/${category.web.slug}`] : []),
      ...(await findListingPaths({ placements: { some: { categoryId } } })),
    ])

    return Response.json({ data: category })
  } catch (e) {
    console.error(`[RW] Unable to update category - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to update category - ${e}`, {
      status: 500,
    })
  }
}

export async function DELETE(
  request: NextRequest,
  props: { params: Promise<{ id: string }> },
) {
  const params = await props.params
  const categoryId = Number(params.id)

  const webId = await findCategoryWebId(categoryId)
  if (webId === null) {
    return Response.json({ error: 'Category not found' }, { status: 404 })
  }

  const denied = await requireWebEditor(request, webId)
  if (denied) return denied

  try {
    const listingPaths = await findListingPaths({
      placements: { some: { categoryId } },
    })

    const category = await prisma.category.delete({
      where: {
        id: categoryId,
      },
      include: {
        web: {
          select: {
            slug: true,
          },
        },
      },
    })

    revalidatePaths([
      ...(category.web ? [`/${category.web.slug}`] : []),
      ...listingPaths,
    ])

    return Response.json({ data: category })
  } catch (e) {
    console.error(`[RW] Unable to delete category - ${e}`)
    Sentry.captureException(e)
    return new Response(`Unable to delete category - ${e}`, {
      status: 500,
    })
  }
}
