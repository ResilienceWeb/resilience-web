/**
 * Web-scoped authorization for the route handlers under `app/api`. A session
 * answers "who is this", not "may they write to *this* web".
 *
 * The guards return a `Response` when the caller is not allowed and `null` when
 * they are, so a handler reads:
 *
 *   const denied = await requireWebEditor(request, webId)
 *   if (denied) return denied
 *
 * A global admin (Better Auth's `role === 'admin'`) passes every check.
 */
import type { NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { getSessionSafe } from '@auth'
import { canUserEditWeb, isUserOwnerOfWeb } from '@db/webAccessRepository'

export interface Caller {
  id: string
  email: string
  name?: string | null
  role?: string | null
}

export async function getCaller(request: NextRequest): Promise<Caller | null> {
  const session = await getSessionSafe(request.headers)
  return session?.user ?? null
}

const forbidden = () =>
  Response.json(
    { error: "You don't have enough permissions to perform this action." },
    { status: 403 },
  )

export async function callerCanEditWeb(
  caller: Caller | null,
  webId: number,
): Promise<boolean> {
  if (!caller?.email || !Number.isInteger(webId)) {
    return false
  }
  if (caller.role === 'admin') {
    return true
  }
  return canUserEditWeb(caller.email, webId)
}

export async function callerOwnsWeb(
  caller: Caller | null,
  webId: number,
): Promise<boolean> {
  if (!caller?.email || !Number.isInteger(webId)) {
    return false
  }
  if (caller.role === 'admin') {
    return true
  }
  return isUserOwnerOfWeb(caller.email, webId)
}

export async function requireWebEditor(
  request: NextRequest,
  webId: number,
): Promise<Response | null> {
  const caller = await getCaller(request)
  return (await callerCanEditWeb(caller, webId)) ? null : forbidden()
}

export async function requireWebOwner(
  request: NextRequest,
  webId: number,
): Promise<Response | null> {
  const caller = await getCaller(request)
  return (await callerOwnsWeb(caller, webId)) ? null : forbidden()
}

/**
 * For routes only a scheduled job calls. With no secret configured every call
 * is refused, so a missing variable can't leave the route open.
 */
export function requireCronSecret(request: NextRequest): Response | null {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get('authorization') ?? ''
  const expected = `Bearer ${secret}`
  if (
    !secret ||
    given.length !== expected.length ||
    !timingSafeEqual(Buffer.from(given), Buffer.from(expected))
  ) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 })
  }
  return null
}
