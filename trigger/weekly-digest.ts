import { schedules } from '@trigger.dev/sdk'
import { callApp } from './callApp'

export const weeklyDigestTask = schedules.task({
  id: 'weekly-digest',
  cron: {
    pattern: '0 10 * * 1',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/weekly-digest'),
})
