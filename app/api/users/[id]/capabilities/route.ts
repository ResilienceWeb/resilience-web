import type { NextRequest } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import prisma from '@prisma-rw'
import { getSessionSafe } from '@auth'
import { isCapability } from '@helpers/capabilities'

type Props = { params: Promise<{ id: string }> }

const listCapabilities = async (userId: string) =>
  (
    await prisma.userCapability.findMany({
      where: { userId },
      select: { capability: true },
      orderBy: { capability: 'asc' },
    })
  ).map((c) => c.capability)

/**
 * GET /api/users/[id]/capabilities
 * The capabilities granted to a user. Site admins only.
 */
export async function GET(request: NextRequest, props: Props) {
  const { id } = await props.params
  const session = await getSessionSafe(request.headers)
  if (session?.user?.role !== 'admin') {
    return new Response('Unauthorized', { status: 403 })
  }

  try {
    return Response.json({ data: await listCapabilities(id) })
  } catch (e) {
    console.error(`[RW] Unable to get user capabilities - ${e}`)
    Sentry.captureException(e)
    return new Response("We couldn't load this person's capabilities.", {
      status: 500,
    })
  }
}

/**
 * PUT /api/users/[id]/capabilities
 * Grants or removes one capability. Site admins only.
 * Body: { capability: string, enabled: boolean }
 */
export async function PUT(request: NextRequest, props: Props) {
  const { id } = await props.params
  const session = await getSessionSafe(request.headers)
  if (session?.user?.role !== 'admin') {
    return new Response('Unauthorized', { status: 403 })
  }

  const { capability, enabled } = await request.json()
  if (!isCapability(capability) || typeof enabled !== 'boolean') {
    return Response.json(
      { error: 'A known capability and enabled: true/false are required' },
      { status: 400 },
    )
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    })
    if (!user) {
      return Response.json({ error: 'User not found' }, { status: 404 })
    }

    if (enabled) {
      await prisma.userCapability.upsert({
        where: { userId_capability: { userId: id, capability } },
        update: {},
        create: { userId: id, capability },
      })
    } else {
      await prisma.userCapability.deleteMany({
        where: { userId: id, capability },
      })
    }

    return Response.json({ data: await listCapabilities(id) })
  } catch (e) {
    console.error(`[RW] Unable to update user capability - ${e}`)
    Sentry.captureException(e)
    return new Response("We couldn't update this person's capabilities.", {
      status: 500,
    })
  }
}
