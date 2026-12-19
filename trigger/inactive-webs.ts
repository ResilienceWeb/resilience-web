import { logger, schedules } from '@trigger.dev/sdk'

// The work happens in the app (see app/api/cron/inactive-webs/route.ts), which
// alone can revalidate a deleted web's pages
async function callApp(path: string) {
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

export const deleteInactiveWebsTask = schedules.task({
  id: 'delete-inactive-webs',
  cron: {
    pattern: '0 9 * * *',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/inactive-webs'),
})

export const inactiveWebsDigestTask = schedules.task({
  id: 'inactive-webs-digest',
  cron: {
    pattern: '0 10 * * 1',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/inactive-webs/digest'),
})
