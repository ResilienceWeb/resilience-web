import type { NextRequest } from 'next/server'
import { requireCronSecret } from '@/lib/api-authorization'
import {
  deletionModeFromEnv,
  sendInactiveWebsDigest,
} from '@/lib/inactive-webs'

export async function POST(request: NextRequest) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const digest = await sendInactiveWebsDigest({
    now: new Date(),
    mode: deletionModeFromEnv(),
  })
  return Response.json(digest)
}
