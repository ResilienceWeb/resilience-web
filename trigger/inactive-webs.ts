import { schedules } from '@trigger.dev/sdk'
import { callApp } from './callApp'

// The work is in app/api/cron/inactive-webs/route.ts, because deleting a web
// has to revalidate its pages
export const deleteInactiveWebsTask = schedules.task({
  id: 'delete-inactive-webs',
  cron: {
    pattern: '0 9 * * *',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/inactive-webs'),
})
