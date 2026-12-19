import type { NextRequest } from 'next/server'
import { requireCronSecret } from '@/lib/api-authorization'
import { sendWeeklyDigest } from '@/lib/weekly-digest'

export async function POST(request: NextRequest) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  return Response.json(await sendWeeklyDigest(new Date()))
}
