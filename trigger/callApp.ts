import { logger } from '@trigger.dev/sdk'

/**
 * Scheduled jobs that need Next (to revalidate pages, say) run as routes under
 * app/api/cron, and their schedule just calls them.
 */
export async function callApp(path: string) {
  const response = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  })
  if (!response.ok) {
    throw new Error(`${path} responded ${response.status}`)
  }
  const result = await response.json()
  logger.log(path, { result })
  return result
}
