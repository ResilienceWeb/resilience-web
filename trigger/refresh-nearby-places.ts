import { schedules } from '@trigger.dev/sdk'
import { callApp } from './callApp'

export const refreshNearbyPlacesTask = schedules.task({
  id: 'refresh-nearby-places',
  cron: {
    pattern: '0 4 * * *',
    timezone: 'Europe/London',
    environments: ['PRODUCTION'],
  },
  run: () => callApp('/api/cron/nearby-places'),
})
