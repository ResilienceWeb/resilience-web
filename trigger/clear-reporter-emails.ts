import { schedules } from '@trigger.dev/sdk'
import { callApp } from './callApp'

export const clearReporterEmailsTask = schedules.task({
  id: 'clear-reporter-emails',
  cron: {
    pattern: '30 9 * * *',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/reporter-emails'),
})
