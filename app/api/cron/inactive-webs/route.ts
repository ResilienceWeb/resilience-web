import type { NextRequest } from 'next/server'
import { requireCronSecret } from '@/lib/api-authorization'
import {
  deletionModeFromEnv,
  runInactiveWebDeletion,
} from '@/lib/inactive-webs'

// Runs here rather than in Trigger.dev because deleting a web has to revalidate
// its cached pages, which only Next can do. The daily Trigger.dev schedule in
// trigger/inactive-webs.ts calls it.
export async function POST(request: NextRequest) {
  const denied = requireCronSecret(request)
  if (denied) return denied

  const summary = await runInactiveWebDeletion({
    now: new Date(),
    mode: deletionModeFromEnv(),
  })
  return Response.json(summary)
}
